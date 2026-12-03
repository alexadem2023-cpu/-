import {onAuthStateChanged, signOut} from 'firebase/auth';
import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {auth} from '../config/firebase';
import {
  AuthProviderSummary,
  checkBootstrapStatus,
  checkIsOwner,
  consumeGoogleRedirectResult,
  getAuthProviderSummary,
  getCafeInfo,
  signOutUser,
  subscribeToUserAccount,
  waitForActiveGoogleAuthFlow,
} from '../services/authService';
import {Cafe, UserAccount} from '../types/models';

export type AuthForcedReason = 'account_or_cafe_suspended' | 'deleted' | null;

const EMPTY_PROVIDERS: AuthProviderSummary = {
  hasPassword: false,
  hasGoogle: false,
  googleEmail: null,
  providersCount: 0,
};

interface AuthContextValue {
  user: UserAccount | null;
  cafe: Cafe | null;
  isOwner: boolean;
  ownerUid: string | null;
  ownerEmail: string | null;
  authProviders: AuthProviderSummary;
  loading: boolean;
  bootstrapped: boolean;
  bootstrapError: boolean;
  bootstrapRetrying: boolean;
  forcedReason: AuthForcedReason;
  googleRedirectError: unknown | null;
  clearForcedReason: () => void;
  clearGoogleRedirectError: () => void;
  refreshBootstrapStatus: () => Promise<void>;
  refreshAuthProviders: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [cafe, setCafe] = useState<Cafe | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [ownerUid, setOwnerUid] = useState<string | null>(null);
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [authProviders, setAuthProviders] = useState<AuthProviderSummary>(EMPTY_PROVIDERS);
  const [loading, setLoading] = useState(true);
  const [bootstrapped, setBootstrapped] = useState(false);
  const [bootstrapError, setBootstrapError] = useState(false);
  const [bootstrapRetrying, setBootstrapRetrying] = useState(false);
  const [forcedReason, setForcedReason] = useState<AuthForcedReason>(null);
  const [googleRedirectError, setGoogleRedirectError] = useState<unknown | null>(null);

  const refreshAuthProviders = useCallback(() => {
    setAuthProviders(getAuthProviderSummary(auth.currentUser));
  }, []);

  const refreshBootstrapStatus = useCallback(async () => {
    setBootstrapRetrying(true);
    try {
      const isInit = await checkBootstrapStatus();
      setBootstrapped(isInit);
      setBootstrapError(false);
    } catch {
      setBootstrapError(true);
    } finally {
      setBootstrapRetrying(false);
    }
  }, []);

  useEffect(() => {
    let unsubUserDoc: (() => void) | null = null;
    let mounted = true;

    const redirectCheckPromise = consumeGoogleRedirectResult().catch((err) => {
      if (mounted) {
        setGoogleRedirectError(err);
      }
      return null;
    });

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubUserDoc) {
        unsubUserDoc();
        unsubUserDoc = null;
      }

      await redirectCheckPromise;
      await waitForActiveGoogleAuthFlow();
      if (!mounted) return;

      const currentAuthUser = auth.currentUser;
      if (!firebaseUser || !currentAuthUser || currentAuthUser.uid !== firebaseUser.uid) {
        setUser(null);
        setCafe(null);
        setIsOwner(false);
        setOwnerUid(null);
        setOwnerEmail(null);
        setAuthProviders(EMPTY_PROVIDERS);
        await refreshBootstrapStatus();
        if (mounted) setLoading(false);
        return;
      }

      setLoading(true);
      setAuthProviders(getAuthProviderSummary(currentAuthUser));
      const ownerFlag = await checkIsOwner(firebaseUser.uid);
      if (!mounted || auth.currentUser?.uid !== firebaseUser.uid) return;
      setIsOwner(ownerFlag);
      setOwnerUid(ownerFlag ? firebaseUser.uid : null);
      setOwnerEmail(ownerFlag ? firebaseUser.email || null : null);

      unsubUserDoc = subscribeToUserAccount(
        firebaseUser.uid,
        async (account) => {
          if (!mounted) return;

          await waitForActiveGoogleAuthFlow();
          if (!mounted || auth.currentUser?.uid !== firebaseUser.uid) return;

          setAuthProviders(getAuthProviderSummary(auth.currentUser));

          if (!account) {
            setUser(null);
            setCafe(null);
            if (ownerFlag) {
              // Standalone platform owner without a /users document
              setForcedReason(null);
              setBootstrapError(false);
              setBootstrapped(true);
              setLoading(false);
              return;
            }
            setForcedReason('deleted');
            setLoading(false);
            await signOut(auth);
            return;
          }

          if (account.status !== 'active') {
            setUser(null);
            setCafe(null);
            if (ownerFlag) {
              setForcedReason(null);
              setBootstrapError(false);
              setBootstrapped(true);
              setLoading(false);
              return;
            }
            setForcedReason('account_or_cafe_suspended');
            setLoading(false);
            await signOut(auth);
            return;
          }

          if (!mounted || auth.currentUser?.uid !== firebaseUser.uid) return;

          setForcedReason(null);
          setBootstrapError(false);
          setBootstrapped(true);
          try {
            const cafeData = account.cafeId ? await getCafeInfo(account.cafeId) : null;
            if (!mounted || auth.currentUser?.uid !== firebaseUser.uid) return;
            if (cafeData && cafeData.status !== 'active' && !ownerFlag) {
              setUser(null);
              setCafe(null);
              setForcedReason('account_or_cafe_suspended');
              setLoading(false);
              await signOut(auth);
              return;
            }
            setUser(account);
            setCafe(cafeData);
          } catch {
            if (mounted && auth.currentUser?.uid === firebaseUser.uid) {
              setUser(account);
              setCafe(null);
            }
          }
          if (mounted) setLoading(false);
        },
        () => {
          if (mounted) {
            setUser(null);
            if (!ownerFlag) {
              setCafe(null);
            }
            setLoading(false);
          }
        }
      );
    });

    return () => {
      mounted = false;
      unsubAuth();
      if (unsubUserDoc) unsubUserDoc();
    };
  }, [refreshBootstrapStatus]);

  const logout = useCallback(async () => {
    setForcedReason(null);
    setGoogleRedirectError(null);
    await signOutUser();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        cafe,
        isOwner,
        ownerUid,
        ownerEmail,
        authProviders,
        loading,
        bootstrapped,
        bootstrapError,
        bootstrapRetrying,
        forcedReason,
        googleRedirectError,
        clearForcedReason: () => setForcedReason(null),
        clearGoogleRedirectError: () => setGoogleRedirectError(null),
        refreshBootstrapStatus,
        refreshAuthProviders,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
