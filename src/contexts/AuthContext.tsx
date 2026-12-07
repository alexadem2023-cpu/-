import {onAuthStateChanged, signOut, User as FirebaseUser} from 'firebase/auth';
import {doc, getDocFromServer} from 'firebase/firestore';
import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';
import {auth, db} from '../config/firebase';
import {
  AuthProviderSummary,
  checkBootstrapStatus,
  checkIsOwner,
  consumeGoogleRedirectResult,
  getAuthProviderSummary,
  getCafeInfo,
  mapUserDoc,
  signOutUser,
  subscribeToUserAccount,
  waitForActiveAuthFlow,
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
  sessionError: unknown | null;
  clearForcedReason: () => void;
  clearGoogleRedirectError: () => void;
  clearSessionError: () => void;
  refreshBootstrapStatus: () => Promise<void>;
  refreshAuthProviders: () => void;
  refreshSession: () => Promise<void>;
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
  const [sessionError, setSessionError] = useState<unknown | null>(null);

  const mountedRef = useRef(true);
  const authRunSeqRef = useRef(0);
  const unsubUserDocRef = useRef<(() => void) | null>(null);
  const redirectCheckPromiseRef = useRef<Promise<UserAccount | null> | null>(null);

  const refreshAuthProviders = useCallback(() => {
    setAuthProviders(getAuthProviderSummary(auth.currentUser));
  }, []);

  const refreshBootstrapStatus = useCallback(async () => {
    setBootstrapRetrying(true);
    try {
      const isInit = await checkBootstrapStatus();
      if (!mountedRef.current) return;
      setBootstrapped(isInit);
      setBootstrapError(false);
    } catch {
      if (!mountedRef.current) return;
      setBootstrapError(true);
    } finally {
      if (mountedRef.current) {
        setBootstrapRetrying(false);
      }
    }
  }, []);

  const hydrateFirebaseUser = useCallback(
    async (firebaseUser: FirebaseUser | null) => {
      const seq = ++authRunSeqRef.current;
      const isStale = () => !mountedRef.current || seq !== authRunSeqRef.current;

      if (unsubUserDocRef.current) {
        unsubUserDocRef.current();
        unsubUserDocRef.current = null;
      }

      if (redirectCheckPromiseRef.current) {
        await redirectCheckPromiseRef.current;
      }
      await waitForActiveAuthFlow();
      if (isStale()) return;

      const currentAuthUser = auth.currentUser;
      if (!firebaseUser || !currentAuthUser || currentAuthUser.uid !== firebaseUser.uid) {
        setUser(null);
        setCafe(null);
        setIsOwner(false);
        setOwnerUid(null);
        setOwnerEmail(null);
        setAuthProviders(EMPTY_PROVIDERS);
        await refreshBootstrapStatus();
        if (!isStale()) {
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setAuthProviders(getAuthProviderSummary(currentAuthUser));
      const ownerFlag = await checkIsOwner(firebaseUser.uid);
      if (isStale() || auth.currentUser?.uid !== firebaseUser.uid) return;

      setIsOwner(ownerFlag);
      setOwnerUid(ownerFlag ? firebaseUser.uid : null);
      setOwnerEmail(ownerFlag ? firebaseUser.email || null : null);

      const processAccount = async (account: UserAccount | null, fromCache: boolean) => {
        if (isStale()) return;
        await waitForActiveAuthFlow();
        if (isStale() || auth.currentUser?.uid !== firebaseUser.uid) return;

        setAuthProviders(getAuthProviderSummary(auth.currentUser));

        let resolvedAccount = account;
        if ((!resolvedAccount || resolvedAccount.status !== 'active') && fromCache) {
          try {
            const serverSnap = await getDocFromServer(doc(db, 'users', firebaseUser.uid));
            if (isStale() || auth.currentUser?.uid !== firebaseUser.uid) return;
            resolvedAccount = serverSnap.exists()
              ? mapUserDoc(serverSnap.id, serverSnap.data())
              : null;
          } catch {
            // If server is unreachable right now and cache simply had a miss while online check fails,
            // wait for live snapshot instead of prematurely deleting/signing out.
            if (!resolvedAccount) {
              return;
            }
          }
        }

        if (isStale() || auth.currentUser?.uid !== firebaseUser.uid) return;

        if (!resolvedAccount) {
          setUser(null);
          setCafe(null);
          if (ownerFlag) {
            setForcedReason(null);
            setSessionError(null);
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

        if (resolvedAccount.status !== 'active') {
          setUser(null);
          setCafe(null);
          if (ownerFlag) {
            setForcedReason(null);
            setSessionError(null);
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

        setForcedReason(null);
        setSessionError(null);
        setBootstrapError(false);
        setBootstrapped(true);
        try {
          const cafeData = resolvedAccount.cafeId
            ? await getCafeInfo(resolvedAccount.cafeId)
            : null;
          if (isStale() || auth.currentUser?.uid !== firebaseUser.uid) return;
          if (cafeData && cafeData.status !== 'active' && !ownerFlag) {
            setUser(null);
            setCafe(null);
            setForcedReason('account_or_cafe_suspended');
            setLoading(false);
            await signOut(auth);
            return;
          }
          setUser(resolvedAccount);
          setCafe(cafeData);
        } catch {
          if (!isStale() && auth.currentUser?.uid === firebaseUser.uid) {
            setUser(resolvedAccount);
            setCafe(null);
          }
        }
        if (!isStale()) {
          setLoading(false);
        }
      };

      unsubUserDocRef.current = subscribeToUserAccount(
        firebaseUser.uid,
        (account, meta) => {
          void processAccount(account, meta.fromCache);
        },
        async (error) => {
          if (isStale() || auth.currentUser?.uid !== firebaseUser.uid) return;
          try {
            const serverSnap = await getDocFromServer(doc(db, 'users', firebaseUser.uid));
            if (isStale() || auth.currentUser?.uid !== firebaseUser.uid) return;
            const fallbackAccount = serverSnap.exists()
              ? mapUserDoc(serverSnap.id, serverSnap.data())
              : null;
            await processAccount(fallbackAccount, false);
            return;
          } catch {
            // Fall through to clean sign-out with explicit error
          }
          if (isStale()) return;
          setUser(null);
          if (!ownerFlag) {
            setCafe(null);
            setSessionError(error || new Error('SESSION_VERIFICATION_FAILED'));
            setLoading(false);
            try {
              await signOut(auth);
            } catch {
              // Ignore sign-out cleanup failure
            }
          } else {
            setLoading(false);
          }
        }
      );
    },
    [refreshBootstrapStatus]
  );

  useEffect(() => {
    mountedRef.current = true;

    redirectCheckPromiseRef.current = consumeGoogleRedirectResult().catch((err) => {
      if (mountedRef.current) {
        setGoogleRedirectError(err);
      }
      return null;
    });

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      void hydrateFirebaseUser(firebaseUser);
    });

    return () => {
      mountedRef.current = false;
      authRunSeqRef.current += 1;
      unsubAuth();
      if (unsubUserDocRef.current) {
        unsubUserDocRef.current();
        unsubUserDocRef.current = null;
      }
    };
  }, [hydrateFirebaseUser]);

  const refreshSession = useCallback(async () => {
    if (auth.currentUser) {
      await hydrateFirebaseUser(auth.currentUser);
    }
  }, [hydrateFirebaseUser]);

  const logout = useCallback(async () => {
    setForcedReason(null);
    setGoogleRedirectError(null);
    setSessionError(null);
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
        sessionError,
        clearForcedReason: () => setForcedReason(null),
        clearGoogleRedirectError: () => setGoogleRedirectError(null),
        clearSessionError: () => setSessionError(null),
        refreshBootstrapStatus,
        refreshAuthProviders,
        refreshSession,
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
