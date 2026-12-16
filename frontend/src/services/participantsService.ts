import { createClient } from '@supabase/supabase-js';
import { backupServerUrl, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Participant, ParticipantView, Team, TeamMember, TeamView } from '../types/admin';
import { exportRowsToExcel, exportRowsToPdf } from './excelExport';
import { getMockDb, pushActivity, subscribeMockDb, updateMockDb } from './mockStore';

export interface SpotMemberInput {
  name: string;
  roll_no: string;
  email: string;
  branch: string;
  section?: string;
  phone: string;
  gender: 'male' | 'female';
}

export interface CreateSpotTeamInput {
  teamName: string;
  leaderPassword: string;
  problemStatementId?: string | null;
  isFormed?: boolean;
  moveExisting?: boolean;
  members: SpotMemberInput[];
}

export function buildParticipantViews(): ParticipantView[] {
  const db = getMockDb();
  const membershipMap = new Map(db.team_members.map((tm) => [tm.participant_id, tm]));
  const teamMap = new Map(db.teams.map((t) => [t.id, t]));
  const attendanceMap = new Map(db.attendance.map((a) => [a.participant_id, a]));

  return db.participants
    .filter((p) => (p as Participant & { role?: string }).role !== 'admin')
    .map((p) => {
      const membership = membershipMap.get(p.id);
      const team = membership ? teamMap.get(membership.team_id) : undefined;
      const att = attendanceMap.get(p.id);

      return {
        ...p,
        team_id: team?.id ?? null,
        team_name: team?.name ?? null,
        team_code: team?.code ?? null,
        team_role: team && membership ? (membership.role ?? null) : null,
        attendance_status: att ? 'present' : 'absent',
        checked_in_at: att?.marked_at ?? null,
      };
    });
}

export function buildTeamViews(): TeamView[] {
  const db = getMockDb();
  const participantViews = buildParticipantViews();
  const participantMap = new Map(participantViews.map((p) => [p.id, p]));
  const problemMap = new Map(db.problem_statements.map((ps) => [ps.id, ps]));
  const submissionMap = new Map(db.submissions.map((s) => [s.team_id, s]));
  const { min_team_size, max_team_size } = db.settings;

  return db.teams.map((team) => {
    const members = db.team_members
      .filter((tm) => tm.team_id === team.id)
      .map((tm) => participantMap.get(tm.participant_id))
      .filter((p): p is ParticipantView => Boolean(p));

    const leader = participantMap.get(team.leader_id) ?? members[0] ?? null;
    const problem = team.problem_statement_id
      ? problemMap.get(team.problem_statement_id) ?? null
      : null;
    const submission = submissionMap.get(team.id) ?? null;
    const memberCount = members.length;

    return {
      ...team,
      leader,
      members,
      member_count: memberCount,
      is_size_valid: memberCount >= min_team_size && memberCount <= max_team_size,
      problem_statement: problem,
      submission,
      submission_status: submission ? 'submitted' : 'pending',
    };
  });
}

export const participantsService = {
  async listParticipants(): Promise<ParticipantView[]> {
    if (isSupabaseConfigured && supabase) {
      // Ready for live Supabase query; falls back cleanly if tables aren't seeded yet
      const { data, error } = await supabase.from('participants').select('*');
      if (!error && data && data.length > 0) {
        // When wired to live tables, merge similarly
      }
    }
    return buildParticipantViews();
  },

  async listTeams(): Promise<TeamView[]> {
    return buildTeamViews();
  },

  async listTeamLeaders(): Promise<ParticipantView[]> {
    if (isSupabaseConfigured && supabase) {
      const [partRes, tmRes, teamsRes] = await Promise.all([
        supabase
          .from('participants')
          .select('*')
          .eq('role', 'participant')
          .order('created_at', { ascending: false }),
        supabase.from('team_members').select('team_id, participant_id, role'),
        supabase.from('teams').select('id, name, code, leader_id'),
      ]);

      if (!partRes.error && partRes.data) {
        const tmByParticipant = new Map<string, { team_id: string; role: string }>();
        for (const tm of (tmRes.data ?? []) as {
          team_id: string;
          participant_id: string;
          role: string;
        }[]) {
          tmByParticipant.set(tm.participant_id, tm);
        }
        const teamById = new Map<string, { id: string; name: string; code: string; leader_id: string }>();
        const teamByLeaderId = new Map<string, { id: string; name: string; code: string }>();
        for (const t of (teamsRes.data ?? []) as {
          id: string;
          name: string;
          code: string;
          leader_id: string;
        }[]) {
          teamById.set(t.id, t);
          if (t.leader_id) teamByLeaderId.set(t.leader_id, t);
        }

        return (partRes.data as ParticipantView[])
          .filter((p) => {
            const tm = tmByParticipant.get(p.id);
            const leadsTeam = teamByLeaderId.has(p.id);
            // Include team leaders and registered leaders who haven't formed a team yet
            return leadsTeam || !tm || tm.role === 'leader';
          })
          .map((p) => {
            const tm = tmByParticipant.get(p.id);
            const team =
              teamByLeaderId.get(p.id) ?? (tm ? teamById.get(tm.team_id) : undefined);
            return {
              ...p,
              team_id: team?.id ?? null,
              team_name: team?.name ?? null,
              team_code: team?.code ?? null,
              team_role: 'leader',
              attendance_status: 'absent',
              checked_in_at: null,
            };
          });
      }
    }

    return buildParticipantViews().filter(
      (p) => p.team_role === 'leader' || p.team_id === null,
    );
  },

  async updateTeam(
    teamId: string,
    patch: Partial<Pick<Team, 'name' | 'code' | 'problem_statement_id' | 'is_formed'>>,
  ): Promise<TeamView | null> {
    if (isSupabaseConfigured && supabase) {
      if (patch.problem_statement_id) {
        const [{ data: psRow }, { count: usedCount }] = await Promise.all([
          supabase
            .from('problem_statements')
            .select('max_teams, code')
            .eq('id', patch.problem_statement_id)
            .maybeSingle(),
          supabase
            .from('teams')
            .select('id', { count: 'exact', head: true })
            .eq('problem_statement_id', patch.problem_statement_id)
            .neq('id', teamId),
        ]);
        const maxTeams = (psRow as { max_teams?: number; code?: string } | null)?.max_teams ?? 5;
        const psCode = (psRow as { code?: string } | null)?.code ?? 'Selected PS';
        if ((usedCount ?? 0) >= maxTeams) {
          throw new Error(`Slot limit reached (${usedCount}/${maxTeams}) for ${psCode}.`);
        }
      }

      const { error } = await supabase.from('teams').update(patch).eq('id', teamId);
      if (error) {
        throw new Error(error.message);
      }
      if (patch.problem_statement_id !== undefined) {
        if (patch.problem_statement_id) {
          const { error: selErr } = await supabase
            .from('problem_statement_selections')
            .upsert(
              { team_id: teamId, problem_statement_id: patch.problem_statement_id },
              { onConflict: 'team_id' },
            );
          if (selErr) {
            throw new Error(selErr.message);
          }
        } else {
          const { error: delErr } = await supabase
            .from('problem_statement_selections')
            .delete()
            .eq('team_id', teamId);
          if (delErr) {
            throw new Error(delErr.message);
          }
        }
      }
    }
    updateMockDb((draft) => {
      const idx = draft.teams.findIndex((t) => t.id === teamId);
      if (idx === -1) return;
      const prevProblemId = draft.teams[idx].problem_statement_id;
      draft.teams[idx] = { ...draft.teams[idx], ...patch };

      if (patch.problem_statement_id !== undefined && patch.problem_statement_id !== prevProblemId) {
        draft.problem_statement_selections = draft.problem_statement_selections.filter(
          (sel) => sel.team_id !== teamId,
        );
        if (patch.problem_statement_id) {
          draft.problem_statement_selections.push({
            id: `pss-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            team_id: teamId,
            problem_statement_id: patch.problem_statement_id,
            selected_at: new Date().toISOString(),
          });
        }
      }

      pushActivity(draft, {
        type: 'team_created',
        title: 'Team updated',
        description: `Updated details for ${draft.teams[idx].name}`,
      });
    });
    return buildTeamViews().find((t) => t.id === teamId) ?? null;
  },

  async updateParticipant(
    participantId: string,
    patch: {
      name: string;
      roll_no: string;
      branch: string;
      section?: string;
      email: string;
      phone: string;
      gender?: 'male' | 'female';
    },
  ): Promise<void> {
    const cleanPatch = {
      name: patch.name.trim(),
      roll_no: patch.roll_no.trim().toUpperCase(),
      branch: patch.branch.trim(),
      section: (patch.section ?? '').trim(),
      email: patch.email.trim().toLowerCase(),
      phone: patch.phone.trim(),
      ...(patch.gender ? { gender: patch.gender } : {}),
    };
    if (!cleanPatch.name || !cleanPatch.roll_no || !cleanPatch.email) {
      throw new Error('Name, Roll No, and Email are required.');
    }
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('participants')
        .update(cleanPatch)
        .eq('id', participantId);
      if (error) {
        throw new Error(error.message);
      }
    }
    updateMockDb((draft) => {
      const idx = draft.participants.findIndex((p) => p.id === participantId);
      if (idx === -1) return;
      draft.participants[idx] = {
        ...draft.participants[idx],
        ...cleanPatch,
      };
      pushActivity(draft, {
        type: 'team_created',
        title: 'Participant updated',
        description: `Admin updated details for ${cleanPatch.name} (${cleanPatch.roll_no})`,
      });
    });
  },

  async removeTeamMember(teamId: string, participantId: string): Promise<void> {
    let deletedParticipantRecord = false;
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('team_members')
        .delete()
        .eq('team_id', teamId)
        .eq('participant_id', participantId);
      if (error) {
        throw new Error(error.message);
      }

      // Free roll_no/email if this removed member does not belong to or lead any other team
      const [{ data: otherTm }, { data: leadTeams }] = await Promise.all([
        supabase
          .from('team_members')
          .select('id')
          .eq('participant_id', participantId)
          .limit(1),
        supabase
          .from('teams')
          .select('id')
          .eq('leader_id', participantId)
          .limit(1),
      ]);
      if ((otherTm ?? []).length === 0 && (leadTeams ?? []).length === 0) {
        const { error: rpcErr } = await supabase.rpc('ptp_admin_delete_participant', {
          p_participant_id: participantId,
        });
        if (rpcErr) {
          await supabase
            .from('participants')
            .delete()
            .eq('id', participantId)
            .eq('role', 'participant');
        }
        deletedParticipantRecord = true;
      }
    } else {
      deletedParticipantRecord = true;
    }
    updateMockDb((draft) => {
      draft.team_members = draft.team_members.filter(
        (tm) => !(tm.team_id === teamId && tm.participant_id === participantId),
      );
      const team = draft.teams.find((t) => t.id === teamId);
      if (team && team.leader_id === participantId) {
        const nextMember = draft.team_members.find((tm) => tm.team_id === teamId);
        if (nextMember) {
          team.leader_id = nextMember.participant_id;
          nextMember.role = 'leader';
        }
      }
      if (
        deletedParticipantRecord &&
        !draft.team_members.some((tm) => tm.participant_id === participantId) &&
        !draft.teams.some((t) => t.leader_id === participantId)
      ) {
        draft.participants = draft.participants.filter((p) => p.id !== participantId);
        draft.attendance = draft.attendance.filter((a) => a.participant_id !== participantId);
      }
    });
  },

  async deleteParticipant(participantId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { data: rpcRes, error: rpcErr } = await supabase.rpc('ptp_admin_delete_participant', {
        p_participant_id: participantId,
      });
      if (rpcErr) {
        // Fallback if RPC is not deployed yet
        await supabase.from('team_members').delete().eq('participant_id', participantId);
        const { error } = await supabase
          .from('participants')
          .delete()
          .eq('id', participantId)
          .eq('role', 'participant');
        if (error) {
          throw new Error(error.message);
        }
      } else if (rpcRes && (rpcRes as { ok?: boolean; error?: string }).ok === false) {
        throw new Error((rpcRes as { error?: string }).error || 'Failed to delete participant.');
      }
    }
    updateMockDb((draft) => {
      draft.participants = draft.participants.filter((p) => p.id !== participantId);
      draft.team_members = draft.team_members.filter((tm) => tm.participant_id !== participantId);
      draft.attendance = draft.attendance.filter((a) => a.participant_id !== participantId);
    });
  },

  async deleteTeam(teamId: string): Promise<void> {
    let remoteMemberIds: string[] = [];
    if (isSupabaseConfigured && supabase) {
      const { data: memberRows } = await supabase
        .from('team_members')
        .select('participant_id')
        .eq('team_id', teamId);
      remoteMemberIds = (memberRows ?? []).map((r: { participant_id: string }) => r.participant_id);

      const { data: rpcRes, error: rpcErr } = await supabase.rpc('ptp_admin_delete_team', {
        p_team_id: teamId,
      });
      if (rpcErr) {
        // Fallback if RPC is not deployed yet
        const { error } = await supabase.from('teams').delete().eq('id', teamId);
        if (error) {
          throw new Error(error.message);
        }
        for (const pid of remoteMemberIds) {
          await supabase
            .from('participants')
            .delete()
            .eq('id', pid)
            .eq('role', 'participant');
        }
      } else if (rpcRes && (rpcRes as { ok?: boolean; error?: string }).ok === false) {
        throw new Error((rpcRes as { error?: string }).error || 'Failed to delete team.');
      }
    }
    updateMockDb((draft) => {
      const target = draft.teams.find((t) => t.id === teamId);
      const localMemberIds = new Set(
        draft.team_members.filter((tm) => tm.team_id === teamId).map((tm) => tm.participant_id),
      );
      for (const pid of remoteMemberIds) localMemberIds.add(pid);

      draft.teams = draft.teams.filter((t) => t.id !== teamId);
      draft.team_members = draft.team_members.filter((tm) => tm.team_id !== teamId);
      draft.participants = draft.participants.filter(
        (p) => !localMemberIds.has(p.id),
      );
      draft.attendance = draft.attendance.filter((a) => !localMemberIds.has(a.participant_id));
      draft.submissions = draft.submissions.filter((s) => s.team_id !== teamId);
      draft.evaluations = draft.evaluations.filter((e) => e.team_id !== teamId);
      if (target) {
        pushActivity(draft, {
          type: 'team_created',
          title: 'Team deleted',
          description: `Deleted team ${target.name} (${target.code}) and removed its members`,
        });
      }
    });
  },

  exportParticipantsExcel(participants: ParticipantView[], format: 'excel' | 'pdf' = 'excel'): void {
    const rows = participants.map((p) => ({
      Name: p.name,
      Email: p.email,
      Branch: p.branch || '—',
      'Roll No': p.roll_no,
      Phone: p.phone,
      Team: p.team_name ?? 'Unassigned',
      'Team Code': p.team_code ?? '—',
      Attendance: p.attendance_status.toUpperCase(),
      'ID Card': p.id_card_status.toUpperCase(),
      'QR Code': p.qr_code,
    }));
    if (format === 'pdf') {
      void exportRowsToPdf(rows, 'Registered Participants', 'ptp-participants.pdf');
    } else {
      exportRowsToExcel(rows, 'Participants', 'ptp-participants.xlsx');
    }
  },

  exportTeamsExcel(teams: TeamView[], format: 'excel' | 'pdf' = 'excel'): void {
    const rows = teams.map((t) => ({
      'Team Name': t.name,
      'Team Code': t.code,
      Leader: t.leader?.name ?? '—',
      'Member Count': t.member_count,
      'Size Status': t.is_size_valid ? 'Valid' : 'Out of range',
      'Problem Statement': t.problem_statement
        ? `${t.problem_statement.code}: ${t.problem_statement.title}`
        : 'Not selected',
      Submission: t.submission_status.toUpperCase(),
    }));
    if (format === 'pdf') {
      void exportRowsToPdf(rows, 'Hackathon Teams', 'ptp-teams.pdf');
    } else {
      exportRowsToExcel(rows, 'Teams', 'ptp-teams.xlsx');
    }
  },

  exportLeadersExcel(leaders: ParticipantView[], format: 'excel' | 'pdf' = 'excel'): void {
    const rows = leaders.map((l) => ({
      Name: l.name,
      Email: l.email,
      'Roll No': l.roll_no,
      Branch: l.branch || '—',
      Phone: l.phone || '—',
      Team: l.team_name ?? 'No Team Yet',
      'Team Code': l.team_code ?? '—',
    }));
    if (format === 'pdf') {
      void exportRowsToPdf(rows, 'Registered Team Leaders', 'ptp-team-leaders.pdf');
    } else {
      exportRowsToExcel(rows, 'Team Leaders', 'ptp-team-leaders.xlsx');
    }
  },

  async createSpotTeam(input: CreateSpotTeamInput): Promise<{ teamId: string; teamCode: string }> {
    const teamName = input.teamName.trim();
    if (!teamName) {
      throw new Error('Team name is required.');
    }
    const validMembers = input.members.filter((m) => m.name.trim() && m.roll_no.trim());
    if (validMembers.length === 0) {
      throw new Error('At least 1 member (Team Leader) with Name and Roll No is required.');
    }
    const leaderEmailInput = validMembers[0].email.trim().toLowerCase();
    if (!leaderEmailInput) {
      throw new Error('Team Leader (Member 1) Email is required for login credentials.');
    }
    const leaderPassword = input.leaderPassword.trim();
    if (leaderPassword.length < 6) {
      throw new Error('Team Leader password must be at least 6 characters.');
    }

    const randSuffix = () => Math.random().toString(36).slice(2, 6).toUpperCase();
    const teamCode = `HS-${1000 + Math.floor(Math.random() * 9000)}`;
    const isFormed = input.isFormed ?? true;
    const problemStatementId = input.problemStatementId || null;

    const preparedMembers = validMembers.map((m) => {
      const cleanRoll = m.roll_no.trim().toUpperCase();
      const safeRollSlug = cleanRoll.toLowerCase().replace(/[^a-z0-9]/g, '');
      const email = m.email.trim().toLowerCase() || `${safeRollSlug || randSuffix().toLowerCase()}@spot.ptp.local`;
      return {
        name: m.name.trim(),
        roll_no: cleanRoll,
        email,
        college: 'MLRITM',
        branch: m.branch.trim() || 'CSE',
        section: (m.section ?? '').trim(),
        gender: m.gender === 'female' ? ('female' as const) : ('male' as const),
        phone: m.phone.trim(),
        qr_code: `HS-${cleanRoll.replace(/[^A-Z0-9]/g, '')}-${randSuffix()}`,
        id_card_status: 'generated' as const,
        role: 'participant' as const,
      };
    });

    // Check duplicate roll numbers / emails inside the form itself
    const seenRolls = new Set<string>();
    const seenEmails = new Set<string>();
    for (const m of preparedMembers) {
      if (seenRolls.has(m.roll_no)) {
        throw new Error(`Duplicate Roll No in form: ${m.roll_no}`);
      }
      if (seenEmails.has(m.email)) {
        throw new Error(`Duplicate Email in form: ${m.email}`);
      }
      seenRolls.add(m.roll_no);
      seenEmails.add(m.email);
    }

    let createdTeamId = `team-spot-${Date.now()}`;
    let createdParticipants: Participant[] = [];
    let createdMemberships: TeamMember[] = [];
    let createdTeamRow: Team | null = null;
    let movedOldTeamIds: { participantId: string; oldTeamId: string }[] = [];

    const resolveOrUpsertMembersInSupabase = async (
      membersPayload: {
        name: string;
        roll_no: string;
        email: string;
        college: string;
        branch: string;
        section: string;
        gender: 'male' | 'female';
        phone: string;
        qr_code: string;
        id_card_status: 'generated';
        role: 'participant';
        auth_user_id?: string;
      }[],
      moveExisting: boolean,
      targetTeamId?: string,
      dryRun = false,
    ): Promise<{
      participants: Participant[];
      newlyInsertedIds: string[];
      detachedLinks: { participantId: string; oldTeamId: string }[];
    }> => {
      if (!supabase) throw new Error('Supabase client not initialized.');
      const [{ data: allParts }, { data: allTms }, { data: allTeams }] = await Promise.all([
        supabase.from('participants').select('id, name, roll_no, email, role, qr_code'),
        supabase.from('team_members').select('id, team_id, participant_id, role'),
        supabase.from('teams').select('id, name, code, leader_id'),
      ]);

      const partList = (allParts ?? []) as {
        id: string;
        name: string;
        roll_no: string;
        email: string;
        role?: string;
        qr_code?: string;
      }[];
      const tmList = (allTms ?? []) as {
        id: string;
        team_id: string;
        participant_id: string;
        role: string;
      }[];
      const teamList = (allTeams ?? []) as {
        id: string;
        name: string;
        code: string;
        leader_id: string;
      }[];
      const teamById = new Map(teamList.map((t) => [t.id, t]));

      const findTeamForParticipantId = (pid: string) => {
        const tm = tmList.find((row) => row.participant_id === pid);
        if (tm && teamById.has(tm.team_id)) return teamById.get(tm.team_id)!;
        return teamList.find((t) => t.leader_id === pid) ?? null;
      };

      const plans: {
        payload: (typeof membersPayload)[number];
        reuseId: string | null;
        extraDuplicateIds: string[];
        oldTeam: { id: string; name: string; code: string; leader_id: string } | null;
      }[] = [];

      const conflicts: string[] = [];

      for (const m of membersPayload) {
        const byRoll = partList.find(
          (p) => (p.roll_no ?? '').trim().toUpperCase() === m.roll_no,
        );
        const byEmail = partList.find(
          (p) => (p.email ?? '').trim().toLowerCase() === m.email,
        );
        const matched = [byRoll, byEmail].filter(
          (p, i, arr): p is NonNullable<typeof p> =>
            Boolean(p) && arr.findIndex((x) => x?.id === p?.id) === i,
        );

        for (const p of matched) {
          if (p.role === 'admin') {
            throw new Error(`Cannot assign admin account ${p.email} as a participant.`);
          }
        }

        const primaryExisting = byRoll ?? byEmail ?? null;
        const extraDuplicateIds = matched
          .filter((p) => p.id !== primaryExisting?.id)
          .map((p) => p.id);

        let blockingTeam: { id: string; name: string; code: string; leader_id: string } | null = null;
        for (const p of matched) {
          const t = findTeamForParticipantId(p.id);
          if (t) {
            if (targetTeamId && t.id === targetTeamId) {
              throw new Error(`${p.name} (${m.roll_no}) is already in this team.`);
            }
            blockingTeam = t;
            break;
          }
        }

        if (blockingTeam && !moveExisting) {
          conflicts.push(
            `${primaryExisting?.name || m.name} (${m.roll_no}) is already in team "${blockingTeam.name}" (${blockingTeam.code})`,
          );
        }

        plans.push({
          payload: m,
          reuseId: primaryExisting?.id ?? null,
          extraDuplicateIds,
          oldTeam: blockingTeam,
        });
      }

      if (conflicts.length > 0) {
        throw new Error(
          `${conflicts.join('; ')}. Remove/delete them from their existing team first, or check "Move existing users from old team".`,
        );
      }

      if (dryRun) {
        return { participants: [], newlyInsertedIds: [], detachedLinks: [] };
      }

      const detachParticipantFromTeam = async (
        pid: string,
        oldTeam: { id: string; name: string; code: string; leader_id: string },
      ) => {
        await supabase!
          .from('team_members')
          .delete()
          .eq('team_id', oldTeam.id)
          .eq('participant_id', pid);
        if (oldTeam.leader_id === pid) {
          const remaining = tmList.filter(
            (tm) => tm.team_id === oldTeam.id && tm.participant_id !== pid,
          );
          if (remaining.length > 0) {
            const nextLeaderId = remaining[0].participant_id;
            await supabase!
              .from('teams')
              .update({ leader_id: nextLeaderId })
              .eq('id', oldTeam.id);
            await supabase!
              .from('team_members')
              .update({ role: 'leader' })
              .eq('team_id', oldTeam.id)
              .eq('participant_id', nextLeaderId);
            oldTeam.leader_id = nextLeaderId;
          } else {
            await supabase!.from('submissions').delete().eq('team_id', oldTeam.id);
            await supabase!.from('teams').delete().eq('id', oldTeam.id);
          }
        }
      };

      const savedParticipants: Participant[] = [];
      const newlyInsertedIds: string[] = [];
      const detachedLinks: { participantId: string; oldTeamId: string }[] = [];

      for (const plan of plans) {
        for (const dupId of plan.extraDuplicateIds) {
          const dupTeam = findTeamForParticipantId(dupId);
          if (dupTeam) {
            await detachParticipantFromTeam(dupId, dupTeam);
            detachedLinks.push({ participantId: dupId, oldTeamId: dupTeam.id });
          }
          await supabase.rpc('ptp_admin_delete_participant', { p_participant_id: dupId });
        }

        if (plan.reuseId) {
          if (plan.oldTeam) {
            await detachParticipantFromTeam(plan.reuseId, plan.oldTeam);
            detachedLinks.push({ participantId: plan.reuseId, oldTeamId: plan.oldTeam.id });
          }
          const { qr_code: _newQr, ...updateFields } = plan.payload;
          const { data: updRow, error: updErr } = await supabase
            .from('participants')
            .update(updateFields)
            .eq('id', plan.reuseId)
            .select('*')
            .single();
          if (updErr || !updRow) {
            throw new Error(updErr?.message || `Failed to reuse participant ${plan.payload.roll_no}.`);
          }
          savedParticipants.push(updRow as Participant);
        } else {
          const { data: insRow, error: insErr } = await supabase
            .from('participants')
            .insert(plan.payload)
            .select('*')
            .single();
          if (insErr || !insRow) {
            throw new Error(insErr?.message || `Failed to create participant ${plan.payload.roll_no}.`);
          }
          const created = insRow as Participant;
          savedParticipants.push(created);
          newlyInsertedIds.push(created.id);
        }
      }

      return { participants: savedParticipants, newlyInsertedIds, detachedLinks };
    };

    if (isSupabaseConfigured && supabase) {
      if (problemStatementId) {
        const [{ data: psRow }, { count: usedCount }] = await Promise.all([
          supabase
            .from('problem_statements')
            .select('max_teams, code')
            .eq('id', problemStatementId)
            .maybeSingle(),
          supabase
            .from('teams')
            .select('id', { count: 'exact', head: true })
            .eq('problem_statement_id', problemStatementId),
        ]);
        const maxTeams = (psRow as { max_teams?: number; code?: string } | null)?.max_teams ?? 5;
        const psCode = (psRow as { code?: string } | null)?.code ?? 'Selected PS';
        if ((usedCount ?? 0) >= maxTeams) {
          throw new Error(`Slot limit reached (${usedCount}/${maxTeams}) for ${psCode}.`);
        }
      }

      // Validate conflicts read-only BEFORE creating auth login or mutating any DB rows
      await resolveOrUpsertMembersInSupabase(
        preparedMembers,
        Boolean(input.moveExisting),
        undefined,
        true,
      );

      const insertedParticipantIds: string[] = [];
      let leaderAuthUserId: string | null = null;

      // Provision Supabase Auth login for Spot Team Leader without touching Admin's browser session
      try {
        const res = await fetch(`${backupServerUrl}/api/admin/create-spot-leader`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: preparedMembers[0].email,
            password: leaderPassword,
            name: preparedMembers[0].name,
          }),
        });
        const json = (await res.json()) as { ok?: boolean; authUserId?: string; error?: string };
        if (res.ok && json.ok && json.authUserId) {
          leaderAuthUserId = json.authUserId;
        } else if (json.error && !json.error.toLowerCase().includes('not configured')) {
          throw new Error(json.error);
        }
      } catch (serverErr) {
        // Fallback to an isolated ephemeral Supabase client (persistSession: false) if backend is unreachable
        const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
        const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
        if (rawUrl && rawKey) {
          const isolatedClient = createClient(rawUrl, rawKey, {
            auth: {
              persistSession: false,
              autoRefreshToken: false,
              detectSessionInUrl: false,
              storageKey: `ptp-spot-signup-${Date.now()}`,
            },
          });
          const { data: signUpData, error: signUpErr } = await isolatedClient.auth.signUp({
            email: preparedMembers[0].email,
            password: leaderPassword,
            options: {
              data: {
                name: preparedMembers[0].name,
                full_name: preparedMembers[0].name,
                role: 'participant',
                admin_visible_password: leaderPassword,
              },
            },
          });
          if (signUpErr) {
            throw new Error(`Leader login creation failed: ${signUpErr.message}`);
          }
          leaderAuthUserId = signUpData.user?.id ?? null;
        } else if (serverErr instanceof Error) {
          throw serverErr;
        }
      }

      const rowsToInsert = preparedMembers.map((m, idx) =>
        idx === 0 && leaderAuthUserId ? { ...m, auth_user_id: leaderAuthUserId } : m,
      );

      try {
        const resolved = await resolveOrUpsertMembersInSupabase(
          rowsToInsert,
          Boolean(input.moveExisting),
        );
        createdParticipants = resolved.participants;
        movedOldTeamIds = resolved.detachedLinks;
        for (const pid of resolved.newlyInsertedIds) insertedParticipantIds.push(pid);

        const leaderId = createdParticipants[0].id;
        const { data: teamData, error: teamErr } = await supabase
          .from('teams')
          .insert({
            name: teamName,
            code: teamCode,
            leader_id: leaderId,
            problem_statement_id: problemStatementId,
            is_formed: isFormed,
          })
          .select('*')
          .single();

        if (teamErr || !teamData) {
          throw new Error(teamErr?.message || 'Failed to create spot registration team.');
        }

        createdTeamRow = teamData as Team;
        createdTeamId = createdTeamRow.id;

        const memberInserts = createdParticipants.map((p, idx) => ({
          team_id: createdTeamId,
          participant_id: p.id,
          role: idx === 0 ? ('leader' as const) : ('member' as const),
        }));

        const { data: tmRows, error: tmErr } = await supabase
          .from('team_members')
          .insert(memberInserts)
          .select('*');

        if (tmErr || !tmRows) {
          throw new Error(tmErr?.message || 'Failed to link spot registration members to team.');
        }

        createdMemberships = tmRows as TeamMember[];

        if (problemStatementId) {
          await supabase
            .from('problem_statement_selections')
            .upsert(
              { team_id: createdTeamId, problem_statement_id: problemStatementId },
              { onConflict: 'team_id' },
            );
        }
      } catch (err) {
        // Rollback newly created rows on partial failure
        if (createdTeamRow) {
          await supabase.from('teams').delete().eq('id', createdTeamRow.id);
        }
        for (const pid of insertedParticipantIds) {
          await supabase.from('participants').delete().eq('id', pid).eq('role', 'participant');
        }
        throw err;
      }
    } else {
      const now = new Date().toISOString();
      createdParticipants = preparedMembers.map((m, idx) => ({
        id: `spot-part-${Date.now()}-${idx}`,
        name: m.name,
        email: m.email,
        college: m.college,
        branch: m.branch,
        roll_no: m.roll_no,
        phone: m.phone,
        qr_code: m.qr_code,
        id_card_status: 'generated',
        avatar_url: null,
        created_at: now,
      }));
      createdTeamRow = {
        id: createdTeamId,
        name: teamName,
        code: teamCode,
        leader_id: createdParticipants[0].id,
        problem_statement_id: problemStatementId,
        created_at: now,
      };
      createdMemberships = createdParticipants.map((p, idx) => ({
        id: `spot-tm-${Date.now()}-${idx}`,
        team_id: createdTeamId,
        participant_id: p.id,
        role: idx === 0 ? ('leader' as const) : ('member' as const),
        joined_at: now,
      }));
    }

    updateMockDb((draft) => {
      for (const link of movedOldTeamIds) {
        draft.team_members = draft.team_members.filter(
          (tm) => !(tm.team_id === link.oldTeamId && tm.participant_id === link.participantId),
        );
      }
      for (const p of createdParticipants) {
        const idx = draft.participants.findIndex((existing) => existing.id === p.id);
        if (idx >= 0) {
          draft.participants[idx] = p;
        } else {
          draft.participants.unshift(p);
        }
      }
      if (createdTeamRow && !draft.teams.some((t) => t.id === createdTeamRow!.id)) {
        draft.teams.unshift(createdTeamRow);
      }
      for (const tm of createdMemberships) {
        if (!draft.team_members.some((existing) => existing.id === tm.id)) {
          draft.team_members.push(tm);
        }
      }
      pushActivity(draft, {
        type: 'team_created',
        title: 'Spot team created',
        description: `Admin created spot registration team ${teamName} (${teamCode}) with ${createdParticipants.length} members`,
      });
    });

    return { teamId: createdTeamId, teamCode };
  },

  async addMemberToTeam(
    teamId: string,
    member: SpotMemberInput & { moveExisting?: boolean },
  ): Promise<void> {
    const cleanName = member.name.trim();
    const cleanRoll = member.roll_no.trim().toUpperCase();
    if (!cleanName || !cleanRoll) {
      throw new Error('Member Name and Roll No are required.');
    }
    const randSuffix = () => Math.random().toString(36).slice(2, 6).toUpperCase();
    const safeRollSlug = cleanRoll.toLowerCase().replace(/[^a-z0-9]/g, '');
    const email =
      member.email.trim().toLowerCase() ||
      `${safeRollSlug || randSuffix().toLowerCase()}@spot.ptp.local`;
    const rowToInsert = {
      name: cleanName,
      roll_no: cleanRoll,
      email,
      college: 'MLRITM',
      branch: member.branch.trim() || 'CSE',
      section: (member.section ?? '').trim(),
      gender: member.gender === 'female' ? ('female' as const) : ('male' as const),
      phone: member.phone.trim(),
      qr_code: `HS-${cleanRoll.replace(/[^A-Z0-9]/g, '')}-${randSuffix()}`,
      id_card_status: 'generated' as const,
      role: 'participant' as const,
    };

    let createdParticipant: Participant | null = null;
    let createdMembership: TeamMember | null = null;
    let detachedLinks: { participantId: string; oldTeamId: string }[] = [];

    if (isSupabaseConfigured && supabase) {
      const [{ data: allParts }, { data: allTms }, { data: allTeams }] = await Promise.all([
        supabase.from('participants').select('id, name, roll_no, email, role'),
        supabase.from('team_members').select('id, team_id, participant_id, role'),
        supabase.from('teams').select('id, name, code, leader_id'),
      ]);

      const partList = (allParts ?? []) as {
        id: string;
        name: string;
        roll_no: string;
        email: string;
        role?: string;
      }[];
      const tmList = (allTms ?? []) as {
        id: string;
        team_id: string;
        participant_id: string;
        role: string;
      }[];
      const teamList = (allTeams ?? []) as {
        id: string;
        name: string;
        code: string;
        leader_id: string;
      }[];
      const teamById = new Map(teamList.map((t) => [t.id, t]));

      const byRoll = partList.find(
        (p) => (p.roll_no ?? '').trim().toUpperCase() === rowToInsert.roll_no,
      );
      const byEmail = partList.find(
        (p) => (p.email ?? '').trim().toLowerCase() === rowToInsert.email,
      );
      const existing = byRoll ?? byEmail ?? null;

      if (existing) {
        if (existing.role === 'admin') {
          throw new Error('Cannot add an admin account as a participant.');
        }
        const existingTm = tmList.find((tm) => tm.participant_id === existing.id);
        const existingTeam = existingTm
          ? teamById.get(existingTm.team_id)
          : teamList.find((t) => t.leader_id === existing.id);

        if (existingTeam) {
          if (existingTeam.id === teamId) {
            throw new Error(`${existing.name} (${cleanRoll}) is already in this team.`);
          }
          if (!member.moveExisting) {
            throw new Error(
              `${existing.name} (${cleanRoll}) is already in team "${existingTeam.name}" (${existingTeam.code}). Remove them first, or tick "Move from existing team".`,
            );
          }
          await supabase
            .from('team_members')
            .delete()
            .eq('team_id', existingTeam.id)
            .eq('participant_id', existing.id);
          detachedLinks.push({ participantId: existing.id, oldTeamId: existingTeam.id });
          if (existingTeam.leader_id === existing.id) {
            const remaining = tmList.filter(
              (tm) => tm.team_id === existingTeam.id && tm.participant_id !== existing.id,
            );
            if (remaining.length > 0) {
              const nextLeaderId = remaining[0].participant_id;
              await supabase
                .from('teams')
                .update({ leader_id: nextLeaderId })
                .eq('id', existingTeam.id);
              await supabase
                .from('team_members')
                .update({ role: 'leader' })
                .eq('team_id', existingTeam.id)
                .eq('participant_id', nextLeaderId);
            } else {
              await supabase.from('submissions').delete().eq('team_id', existingTeam.id);
              await supabase.from('teams').delete().eq('id', existingTeam.id);
            }
          }
        }

        const { qr_code: _newQr, ...updateFields } = rowToInsert;
        const { data: updRow, error: updErr } = await supabase
          .from('participants')
          .update(updateFields)
          .eq('id', existing.id)
          .select('*')
          .single();
        if (updErr || !updRow) {
          throw new Error(updErr?.message || 'Failed to update existing participant record.');
        }
        createdParticipant = updRow as Participant;
      } else {
        const { data: partRow, error: partErr } = await supabase
          .from('participants')
          .insert(rowToInsert)
          .select('*')
          .single();
        if (partErr || !partRow) {
          throw new Error(partErr?.message || 'Failed to create member record.');
        }
        createdParticipant = partRow as Participant;
      }

      const { data: tmRow, error: tmErr } = await supabase
        .from('team_members')
        .insert({
          team_id: teamId,
          participant_id: createdParticipant.id,
          role: 'member',
        })
        .select('*')
        .single();

      if (tmErr || !tmRow) {
        if (!existing) {
          await supabase.from('participants').delete().eq('id', createdParticipant.id);
        }
        throw new Error(tmErr?.message || 'Failed to link member to team.');
      }
      createdMembership = tmRow as TeamMember;
    } else {
      const now = new Date().toISOString();
      createdParticipant = {
        id: `spot-part-${Date.now()}`,
        name: rowToInsert.name,
        email: rowToInsert.email,
        college: rowToInsert.college,
        branch: rowToInsert.branch,
        roll_no: rowToInsert.roll_no,
        phone: rowToInsert.phone,
        qr_code: rowToInsert.qr_code,
        id_card_status: 'generated',
        avatar_url: null,
        created_at: now,
      };
      createdMembership = {
        id: `spot-tm-${Date.now()}`,
        team_id: teamId,
        participant_id: createdParticipant.id,
        role: 'member',
        joined_at: now,
      };
    }

    updateMockDb((draft) => {
      for (const link of detachedLinks) {
        draft.team_members = draft.team_members.filter(
          (tm) => !(tm.team_id === link.oldTeamId && tm.participant_id === link.participantId),
        );
      }
      if (createdParticipant) {
        const idx = draft.participants.findIndex(
          (existing) => existing.id === createdParticipant!.id,
        );
        if (idx >= 0) {
          draft.participants[idx] = createdParticipant;
        } else {
          draft.participants.unshift(createdParticipant);
        }
      }
      if (
        createdMembership &&
        !draft.team_members.some((existing) => existing.id === createdMembership!.id)
      ) {
        draft.team_members.push(createdMembership);
      }
      pushActivity(draft, {
        type: 'team_created',
        title: 'Member added by Admin',
        description: `Added ${cleanName} (${cleanRoll}) to team`,
      });
    });
  },

  async setTeamLeader(teamId: string, newLeaderParticipantId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error: teamErr } = await supabase
        .from('teams')
        .update({ leader_id: newLeaderParticipantId })
        .eq('id', teamId);
      if (teamErr) {
        throw new Error(teamErr.message);
      }
      await supabase
        .from('team_members')
        .update({ role: 'member' })
        .eq('team_id', teamId)
        .neq('participant_id', newLeaderParticipantId);
      const { error: leaderRoleErr } = await supabase
        .from('team_members')
        .update({ role: 'leader' })
        .eq('team_id', teamId)
        .eq('participant_id', newLeaderParticipantId);
      if (leaderRoleErr) {
        throw new Error(leaderRoleErr.message);
      }
    }

    updateMockDb((draft) => {
      const team = draft.teams.find((t) => t.id === teamId);
      if (team) {
        team.leader_id = newLeaderParticipantId;
      }
      for (const tm of draft.team_members) {
        if (tm.team_id === teamId) {
          tm.role = tm.participant_id === newLeaderParticipantId ? 'leader' : 'member';
        }
      }
    });
  },

  async listUserPasswords(): Promise<Record<string, string | null>> {
    try {
      const res = await fetch(`${backupServerUrl}/api/admin/user-passwords`);
      if (!res.ok) return {};
      const json = (await res.json()) as {
        ok?: boolean;
        passwords?: Record<string, string | null>;
      };
      return json.ok && json.passwords ? json.passwords : {};
    } catch {
      return {};
    }
  },

  async setUserPassword(email: string, password: string, name?: string): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();
    if (!cleanEmail || cleanPassword.length < 6) {
      throw new Error('Valid email and password (min 6 characters) are required.');
    }
    const res = await fetch(`${backupServerUrl}/api/admin/set-user-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        password: cleanPassword,
        name: name?.trim() || 'Participant',
      }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      throw new Error(json.error || 'Failed to update user password.');
    }
  },

  subscribe(listener: () => void): () => void {
    return subscribeMockDb(listener);
  },
};
