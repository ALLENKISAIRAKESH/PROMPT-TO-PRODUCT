import { getActiveSupabaseMode, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AuthSession, RegistrationPayload, UserGender } from '../types/auth';

export interface ParticipantAuthResult {
  session: AuthSession;
  application: RegistrationPayload;
}

function generateQrCode(rollNo: string): string {
  const cleanRoll = rollNo.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'HACKER';
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `HS-${cleanRoll}-${rand}`;
}

export const participantAuthService = {
  async signUpTeamLeader(payload: RegistrationPayload): Promise<ParticipantAuthResult> {
    const email = payload.email.trim();
    const password = payload.password ?? '';

    if (!isSupabaseConfigured || !supabase) {
      return {
        session: { name: payload.name.trim(), email, role: 'user' },
        application: { ...payload, email },
      };
    }

    const { data: dupData } = await supabase.rpc('ptp_check_duplicate_participant', {
      p_email: email,
      p_phone: (payload.mobileNumber ?? '').trim(),
      p_roll_no: (payload.rollNo ?? '').trim(),
    });
    if (dupData && dupData.ok === false && dupData.message) {
      throw new Error(dupData.message as string);
    }

    let authUserId: string | null = null;
    let hasSession = false;

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: payload.name.trim(),
          role: 'participant',
          admin_visible_password: password,
        },
      },
    });

    if (authError) {
      const msg = authError.message.toLowerCase();
      if (msg.includes('already registered') || msg.includes('already exists')) {
        // Safe recovery for partially registered accounts (Auth created, profile missing)
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError || !signInData.user) {
          throw new Error('This email is already registered. Please log in with your password.');
        }
        authUserId = signInData.user.id;
        hasSession = Boolean(signInData.session);

        const { data: existingProfile } = await supabase
          .from('participants')
          .select('*')
          .eq('auth_user_id', authUserId)
          .maybeSingle();

        if (existingProfile) {
          return {
            session: {
              name: existingProfile.name,
              email: existingProfile.email,
              role: existingProfile.role === 'admin' ? 'admin' : 'user',
            },
            application: {
              name: existingProfile.name,
              email: existingProfile.email,
              gender: (existingProfile.gender as UserGender) ?? payload.gender ?? 'male',
              branch: existingProfile.branch,
              section: existingProfile.section,
              rollNo: existingProfile.roll_no,
              mobileNumber: existingProfile.phone,
              avatarId: existingProfile.avatar_url ?? payload.avatarId,
            },
          };
        }
      } else {
        throw new Error(authError.message || 'Unable to create account.');
      }
    } else if (!authData.user) {
      throw new Error('Unable to create account.');
    } else {
      authUserId = authData.user.id;
      hasSession = Boolean(authData.session);
    }

    if (!hasSession) {
      throw new Error('Account created. Please confirm your email address, then log in.');
    }

    const qrCode = generateQrCode(payload.rollNo ?? '');
    const { data: inserted, error: insertError } = await supabase
      .from('participants')
      .insert({
        auth_user_id: authUserId,
        name: payload.name.trim(),
        email,
        roll_no: (payload.rollNo ?? '').trim(),
        branch: (payload.branch ?? '').trim(),
        section: (payload.section ?? '').trim(),
        gender: (payload.gender ?? 'male') as UserGender,
        phone: (payload.mobileNumber ?? '').trim(),
        qr_code: qrCode,
        avatar_url: payload.avatarId ?? null,
        role: 'participant',
      })
      .select('*')
      .single();

    if (insertError) {
      if (insertError.code === '23505') {
        throw new Error('This Roll No or Email is already registered.');
      }
      throw new Error(insertError.message || 'Failed to save participant profile.');
    }

    return {
      session: {
        name: inserted.name,
        email: inserted.email,
        role: 'user',
      },
      application: {
        name: inserted.name,
        email: inserted.email,
        gender: (inserted.gender as UserGender) ?? payload.gender ?? 'male',
        branch: inserted.branch,
        section: inserted.section,
        rollNo: inserted.roll_no,
        mobileNumber: inserted.phone,
        avatarId: inserted.avatar_url ?? payload.avatarId,
      },
    };
  },

  async signInTeamLeader(emailInput: string, password: string): Promise<ParticipantAuthResult> {
    const email = emailInput.trim().toLowerCase();

    if (!isSupabaseConfigured || !supabase) {
      return {
        session: {
          name: email.split('@')[0] || 'Participant',
          email,
          role: 'user',
        },
        application: {
          name: email.split('@')[0] || 'Participant',
          email,
        },
      };
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError || !authData.user) {
      throw new Error(authError?.message || 'Invalid email or password.');
    }

    if (password && authData.user.user_metadata?.admin_visible_password !== password) {
      void supabase.auth
        .updateUser({
          data: {
            ...(authData.user.user_metadata ?? {}),
            admin_visible_password: password,
          },
        })
        .catch(() => {});
    }

    const { data: participant, error: profileError } = await supabase
      .from('participants')
      .select('*')
      .eq('auth_user_id', authData.user.id)
      .maybeSingle();

    if (profileError) {
      throw new Error(profileError.message || 'Failed to load participant profile.');
    }

    if (!participant || participant.id_card_status === 'revoked') {
      await supabase.auth.signOut();
      throw new Error('Access denied: This account has been removed by an administrator.');
    }

    const isAdmin = participant.role === 'admin';
    const resolvedName =
      participant?.name ||
      (authData.user.user_metadata?.full_name as string | undefined) ||
      email.split('@')[0] ||
      'Participant';

    return {
      session: {
        name: resolvedName,
        email: participant?.email ?? authData.user.email ?? email,
        role: isAdmin ? 'admin' : 'user',
      },
      application: {
        name: resolvedName,
        email: participant?.email ?? authData.user.email ?? email,
        gender: (participant?.gender as UserGender) ?? 'male',
        branch: participant?.branch ?? '',
        section: participant?.section ?? '',
        rollNo: participant?.roll_no ?? '',
        mobileNumber: participant?.phone ?? '',
        avatarId: participant?.avatar_url ?? undefined,
      },
    };
  },

  async verifyActiveParticipant(expectedEmail?: string): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return true;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    if (getActiveSupabaseMode() === 'backup-server') return true;
    try {
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr) {
        return true;
      }
      const uid = userData.user?.id;
      if (!uid) return false;
      const { data: participant, error } = await supabase
        .from('participants')
        .select('id, email, role, id_card_status')
        .eq('auth_user_id', uid)
        .maybeSingle();
      if (error) {
        // Never kick a logged-in participant out during transient DB/RLS/network hiccups
        return true;
      }
      if (!participant || participant.id_card_status === 'revoked') {
        return false;
      }
      if (expectedEmail && participant.email.toLowerCase() !== expectedEmail.toLowerCase()) {
        return false;
      }
      return true;
    } catch {
      // Keep active session intact during transient offline/network errors
      return true;
    }
  },

  async signOutTeamLeader(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
  },
};
