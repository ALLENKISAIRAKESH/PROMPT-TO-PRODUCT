import { getAvatarsByGender } from '../data/avatars';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { TeamDetails, TeamMember } from '../types/auth';

interface RpcResult {
  ok: boolean;
  error?: string;
}

async function hasActiveSupabaseSession(): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session?.user);
}

function splitBranchSection(branchSection: string): { branch: string; section: string } {
  const parts = branchSection.split(' - ');
  const branch = parts[0]?.trim() ?? '';
  const section = parts[1]?.replace(/^Sec\s+/i, '').trim() ?? '';
  return { branch, section };
}

function formatMembersForRpc(team: TeamDetails) {
  return team.members.map((m) => {
    const { branch, section } = splitBranchSection(m.branchSection || '');
    const gender = m.gender ?? 'male';
    return {
      name: m.name,
      email: m.email ?? '',
      phone: m.mobileNumber ?? '',
      rollNo: m.rollNo,
      branch,
      section,
      gender,
      role: m.role,
      avatarId: getAvatarsByGender(gender)[0].id,
    };
  });
}

export const userTeamService = {
  async fetchMyTeam(): Promise<TeamDetails | null> {
    if (!(await hasActiveSupabaseSession()) || !supabase) return null;
    const { data, error } = await supabase.rpc('get_my_team');
    if (error || !data) return null;
    const row = data as {
      teamName?: string;
      teamCode?: string;
      leadEmail?: string;
      isFormed?: boolean;
      teamPhoto?: string | null;
      problemStatementId?: string | null;
      members?: TeamMember[];
    };
    if (!row.teamCode || !row.leadEmail) return null;
    return {
      teamName: row.teamName ?? 'Team',
      teamCode: row.teamCode,
      leadEmail: row.leadEmail,
      isFormed: Boolean(row.isFormed),
      teamPhoto: row.teamPhoto ?? undefined,
      problemStatementId: row.problemStatementId ?? undefined,
      members: Array.isArray(row.members) ? row.members : [],
    };
  },

  async submitAndLockTeam(team: TeamDetails): Promise<RpcResult> {
    if (!(await hasActiveSupabaseSession()) || !supabase) return { ok: true };

    const { data, error } = await supabase.rpc('submit_and_lock_team', {
      p_team_name: team.teamName,
      p_team_code: team.teamCode,
      p_team_photo: team.teamPhoto ?? null,
      p_members: formatMembersForRpc(team),
    });
    if (error) return { ok: false, error: error.message };
    return (data as RpcResult) ?? { ok: true };
  },

  async updateMyLockedTeam(team: TeamDetails): Promise<RpcResult> {
    if (!(await hasActiveSupabaseSession()) || !supabase) return { ok: true };

    const { data, error } = await supabase.rpc('update_my_team', {
      p_team_name: team.teamName,
      p_team_photo: team.teamPhoto ?? null,
      p_members: formatMembersForRpc(team),
    });
    if (error) return { ok: false, error: error.message };
    return (data as RpcResult) ?? { ok: true };
  },

  async updateTeam(
    teamCode: string,
    updates: { teamName?: string; isFormed?: boolean; teamPhoto?: string | null },
  ): Promise<void> {
    if (!(await hasActiveSupabaseSession()) || !supabase) return;
    const patch: Record<string, unknown> = {};
    if (updates.teamName !== undefined) patch.name = updates.teamName;
    if (updates.isFormed !== undefined) patch.is_formed = updates.isFormed;
    if (updates.teamPhoto !== undefined) patch.team_photo = updates.teamPhoto;
    if (Object.keys(patch).length === 0) return;

    await supabase.from('teams').update(patch).eq('code', teamCode);
  },

  async disbandTeam(teamCode: string): Promise<void> {
    if (!(await hasActiveSupabaseSession()) || !supabase) return;
    await supabase.from('teams').delete().eq('code', teamCode);
  },
};
