import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { authService } from '../services/authService';
import type { AdminUser } from '../types/admin';

interface AdminAuthContextValue {
  admin: AdminUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AdminUser>;
  signOut: () => Promise<void>;
  refreshAdmin: () => Promise<AdminUser | null>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    authService
      .getCurrentAdmin()
      .then((user) => {
        if (mounted) setAdmin(user);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    if (isSupabaseConfigured && supabase) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!mounted) return;
        if (!session?.user) {
          setAdmin(null);
        } else {
          void authService.getCurrentAdmin().then((adminUser) => {
            if (mounted) setAdmin(adminUser);
          });
        }
      });
      return () => {
        mounted = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const user = await authService.signIn(email, password);
    setAdmin(user);
    return user;
  }, []);

  const signOut = useCallback(async () => {
    await authService.signOut();
    setAdmin(null);
  }, []);

  const refreshAdmin = useCallback(async () => {
    const user = await authService.getCurrentAdmin();
    setAdmin(user);
    return user;
  }, []);

  const value = useMemo(
    () => ({ admin, loading, signIn, signOut, refreshAdmin }),
    [admin, loading, signIn, signOut, refreshAdmin],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return ctx;
}
