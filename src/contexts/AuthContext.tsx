import {onAuthStateChanged, signOut} from 'firebase/auth';
import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {auth} from '../config/firebase';
import {
  checkBootstrapStatus,
  getCafeInfo,
  signOutUser,
  subscribeToUserAccount,
} from '../services/authService';
import {Cafe, UserAccount} from '../types/models';

export type AuthForcedReason = 'suspended' | 'deleted' | null;

interface AuthContextValue {
  user: UserAccount | null;
  cafe: Cafe | null;
  loading: boolean;
  bootstrapped: boolean;
  forcedReason: AuthForcedReason;
  clearForcedReason: () => void;
  refreshBootstrapStatus: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [cafe, setCafe] = useState<Cafe | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrapped, setBootstrapped] = useState(true);
  const [forcedReason, setForcedReason] = useState<AuthForcedReason>(null);

  const refreshBootstrapStatus = useCallback(async () => {
    try {
      const isInit = await checkBootstrapStatus();
      setBootstrapped(isInit);
    } catch {
      setBootstrapped(true);
    }
  }, []);

  useEffect(() => {
    let unsubUserDoc: (() => void) | null = null;
    let mounted = true;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubUserDoc) {
        unsubUserDoc();
        unsubUserDoc = null;
      }

      if (!firebaseUser) {
        if (!mounted) return;
        setUser(null);
        setCafe(null);
        await refreshBootstrapStatus();
        if (mounted) setLoading(false);
        return;
      }

      setLoading(true);
      unsubUserDoc = subscribeToUserAccount(
        firebaseUser.uid,
        async (account) => {
          if (!mounted) return;

          if (!account) {
            setUser(null);
            setCafe(null);
            setForcedReason('deleted');
            setLoading(false);
            await signOut(auth);
            return;
          }

          if (account.status === 'suspended') {
            setUser(null);
            setCafe(null);
            setForcedReason('suspended');
            setLoading(false);
            await signOut(auth);
            return;
          }

          setForcedReason(null);
          setUser(account);
          setBootstrapped(true);
          try {
            const cafeData = await getCafeInfo(account.cafeId);
            if (mounted) setCafe(cafeData);
          } catch {
            // Cafe doc might not exist briefly during batch commit; ignore transient read
          }
          if (mounted) setLoading(false);
        },
        () => {
          if (mounted) {
            setUser(null);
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
    await signOutUser();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        cafe,
        loading,
        bootstrapped,
        forcedReason,
        clearForcedReason: () => setForcedReason(null),
        refreshBootstrapStatus,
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
