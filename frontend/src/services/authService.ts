import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AdminUser } from '../types/admin';

const ADMIN_SESSION_KEY = 'pixelhacks_admin_auth';

export const authService = {
  async signIn(email: string, password: string): Promise<AdminUser> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      throw new Error('Email and password are required.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (error || !data.user) {
        throw new Error(error?.message || 'Invalid admin credentials.');
      }

      const { data: participant, error: roleError } = await supabase
        .from('participants')
        .select('id, name, email, role')
        .eq('auth_user_id', data.user.id)
        .maybeSingle();

      if (roleError || !participant || participant.role !== 'admin') {
        await supabase.auth.signOut();
        throw new Error('Access denied: This account does not have admin privileges.');
      }

      const user: AdminUser = {
        id: data.user.id,
        email: participant.email ?? data.user.email ?? normalizedEmail,
        name:
          participant.name ||
          (data.user.user_metadata?.full_name as string | undefined) ||
          normalizedEmail.split('@')[0] ||
          'Admin',
        role: 'super_admin',
        allowed_routes: Array.isArray(data.user.user_metadata?.allowed_routes)
          ? (data.user.user_metadata.allowed_routes as string[])
          : null,
      };
      return user;
    }

    // Mock / local auth mode when Supabase env vars are not configured
    await new Promise((r) => setTimeout(r, 250));
    if (password.length < 4) {
      throw new Error('Password must be at least 4 characters.');
    }
    const localName =
      normalizedEmail === 'admin@pixelhacks.dev'
        ? 'Saranya K'
        : normalizedEmail
            .split('@')[0]
            .split(/[._-]+/)
            .filter(Boolean)
            .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
            .join(' ');

    const mockUser: AdminUser = {
      id: 'adm-1',
      email: normalizedEmail,
      name: localName || 'Prompt to Product Admin',
      role: 'super_admin',
    };
    window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(mockUser));
    return mockUser;
  },

  async signOut(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  },

  async getCurrentAdmin(): Promise<AdminUser | null> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return null;

      const { data: participant } = await supabase
        .from('participants')
        .select('id, name, email, role')
        .eq('auth_user_id', user.id)
        .maybeSingle();

      if (!participant || participant.role !== 'admin') {
        return null;
      }

      return {
        id: user.id,
        email: participant.email ?? user.email ?? '',
        name:
          participant.name ||
          (user.user_metadata?.full_name as string | undefined) ||
          user.email?.split('@')[0] ||
          'Admin',
        role: 'super_admin',
        allowed_routes: Array.isArray(user.user_metadata?.allowed_routes)
          ? (user.user_metadata.allowed_routes as string[])
          : null,
      };
    }

    try {
      const raw = window.localStorage.getItem(ADMIN_SESSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AdminUser;
    } catch {
      return null;
    }
  },
};
