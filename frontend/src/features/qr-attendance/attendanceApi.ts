import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { DEFAULT_EVENT_ID, parseAttendanceQrPayload, parseTeamQrPayload } from './attendanceUtils';
import type {
  AttendanceApiError,
  AttendanceParticipantOption,
  AttendanceRecordRow,
  AttendanceSession,
  MarkAttendanceResponse,
  MintTokenResponse,
  ParticipantSessionStatus,
  ResolveQrResponse,
} from './types';

function notConfigured(): AttendanceApiError {
  return {
    ok: false,
    code: 'SUPABASE_NOT_CONFIGURED',
    error: 'Supabase is not configured. Add staging credentials in .env to use live QR attendance.',
  };
}

export const attendanceApi = {
  isConfigured(): boolean {
    return Boolean(isSupabaseConfigured && supabase);
  },

  async mintAttendanceToken(
    eventId = DEFAULT_EVENT_ID,
  ): Promise<MintTokenResponse | AttendanceApiError> {
    if (!isSupabaseConfigured || !supabase) return notConfigured();

    const { data, error } = await supabase.rpc('ptp_mint_attendance_token', {
      p_event_id: eventId,
    });

    if (error) {
      return { ok: false, code: 'TEMPORARY_FAILURE', error: error.message };
    }
    return data as MintTokenResponse | AttendanceApiError;
  },

  async mintTeamMemberQr(
    teamCode: string,
    rollNo: string,
    eventId = DEFAULT_EVENT_ID,
  ): Promise<MintTokenResponse | AttendanceApiError> {
    if (!isSupabaseConfigured || !supabase) return notConfigured();

    const { data, error } = await supabase.rpc('ptp_mint_team_member_qr', {
      p_team_code: teamCode,
      p_roll_no: rollNo,
      p_event_id: eventId,
    });

    if (error) {
      return { ok: false, code: 'TEMPORARY_FAILURE', error: error.message };
    }
    return data as MintTokenResponse | AttendanceApiError;
  },

  async getMyAttendanceStatus(
    eventId = DEFAULT_EVENT_ID,
  ): Promise<{ ok: true; sessions: ParticipantSessionStatus[] } | AttendanceApiError> {
    if (!isSupabaseConfigured || !supabase) return notConfigured();

    const { data, error } = await supabase.rpc('ptp_get_my_attendance_status', {
      p_event_id: eventId,
    });

    if (error) {
      return { ok: false, code: 'TEMPORARY_FAILURE', error: error.message };
    }
    return data as { ok: true; sessions: ParticipantSessionStatus[] } | AttendanceApiError;
  },

  async listSessions(eventId = DEFAULT_EVENT_ID): Promise<AttendanceSession[]> {
    if (!isSupabaseConfigured || !supabase) return [];

    const { data, error } = await supabase
      .from('ptp_attendance_sessions')
      .select('*')
      .eq('event_id', eventId)
      .order('opens_at', { ascending: true });

    if (error || !data) return [];
    const rows = data as AttendanceSession[];
    const now = Date.now();
    for (const s of rows) {
      const closesMs = new Date(s.closes_at).getTime();
      const opensMs = new Date(s.opens_at).getTime();
      if (s.state !== 'open' || now < opensMs || closesMs - now < 3600_000) {
        void this.manageSession({ action: 'open', sessionId: s.id }).catch(() => {});
      }
    }
    return rows;
  },

  async manageSession(params: {
    action: 'create' | 'open' | 'close';
    sessionId?: string;
    name?: string;
    opensAt?: string;
    closesAt?: string;
    eventId?: string;
  }): Promise<{ ok: true; session: AttendanceSession } | AttendanceApiError> {
    if (!isSupabaseConfigured || !supabase) return notConfigured();

    const { data, error } = await supabase.rpc('ptp_manage_attendance_session', {
      p_action: params.action,
      p_session_id: params.sessionId ?? null,
      p_name: params.name ?? null,
      p_opens_at: params.opensAt ?? null,
      p_closes_at: params.closesAt ?? null,
      p_event_id: params.eventId ?? DEFAULT_EVENT_ID,
    });

    if (error) {
      return { ok: false, code: 'TEMPORARY_FAILURE', error: error.message };
    }
    return data as { ok: true; session: AttendanceSession } | AttendanceApiError;
  },

  async resolveAttendanceQr(
    sessionId: string,
    payload: string,
    eventId = DEFAULT_EVENT_ID,
  ): Promise<ResolveQrResponse | AttendanceApiError> {
    const parsed = parseAttendanceQrPayload(payload);
    if (!parsed.valid) {
      return {
        ok: false,
        code: 'INVALID_QR',
        error: parsed.reason ?? 'Invalid attendance QR format.',
      };
    }

    if (!isSupabaseConfigured || !supabase) return notConfigured();

    let { data, error } = await supabase.rpc('ptp_resolve_attendance_qr', {
      p_session_id: sessionId,
      p_payload: payload.trim(),
      p_event_id: eventId,
    });

    if (!error && (data as AttendanceApiError | null)?.code === 'SESSION_CLOSED') {
      await this.manageSession({ action: 'open', sessionId, eventId });
      ({ data, error } = await supabase.rpc('ptp_resolve_attendance_qr', {
        p_session_id: sessionId,
        p_payload: payload.trim(),
        p_event_id: eventId,
      }));
    }

    if (error) {
      return { ok: false, code: 'TEMPORARY_FAILURE', error: error.message };
    }
    return data as ResolveQrResponse | AttendanceApiError;
  },

  async markAttendance(params: {
    sessionId: string;
    source: 'qr' | 'manual';
    payload?: string;
    participantId?: string;
    reason?: string;
    eventId?: string;
  }): Promise<MarkAttendanceResponse | AttendanceApiError> {
    if (!isSupabaseConfigured || !supabase) return notConfigured();

    if (params.source === 'qr') {
      const parsed = parseAttendanceQrPayload(params.payload ?? '');
      if (!parsed.valid) {
        return {
          ok: false,
          code: 'INVALID_QR',
          error: parsed.reason ?? 'Invalid attendance QR format.',
        };
      }
    }

    const resolvedReason =
      params.source === 'manual'
        ? params.reason?.trim() || 'Manual check-in by Admin'
        : params.reason?.trim() ?? null;

    let { data, error } = await supabase.rpc('ptp_mark_attendance', {
      p_session_id: params.sessionId,
      p_payload: params.payload?.trim() ?? null,
      p_participant_id: params.participantId ?? null,
      p_source: params.source,
      p_reason: resolvedReason,
      p_event_id: params.eventId ?? DEFAULT_EVENT_ID,
    });

    if (!error && (data as AttendanceApiError | null)?.code === 'SESSION_CLOSED') {
      await this.manageSession({
        action: 'open',
        sessionId: params.sessionId,
        eventId: params.eventId ?? DEFAULT_EVENT_ID,
      });
      ({ data, error } = await supabase.rpc('ptp_mark_attendance', {
        p_session_id: params.sessionId,
        p_payload: params.payload?.trim() ?? null,
        p_participant_id: params.participantId ?? null,
        p_source: params.source,
        p_reason: resolvedReason,
        p_event_id: params.eventId ?? DEFAULT_EVENT_ID,
      }));
    }

    if (error) {
      return { ok: false, code: 'TEMPORARY_FAILURE', error: error.message };
    }
    return data as MarkAttendanceResponse | AttendanceApiError;
  },

  async correctAttendance(params: {
    recordId: string;
    newState: 'present' | 'revoked';
    reason: string;
    eventId?: string;
  }): Promise<{ ok: true } | AttendanceApiError> {
    if (!isSupabaseConfigured || !supabase) return notConfigured();

    const { data, error } = await supabase.rpc('ptp_correct_attendance', {
      p_record_id: params.recordId,
      p_new_state: params.newState,
      p_reason: params.reason.trim(),
      p_event_id: params.eventId ?? DEFAULT_EVENT_ID,
    });

    if (error) {
      return { ok: false, code: 'TEMPORARY_FAILURE', error: error.message };
    }
    return data as { ok: true } | AttendanceApiError;
  },

  async listRecords(
    eventId = DEFAULT_EVENT_ID,
    sessionId?: string,
  ): Promise<AttendanceRecordRow[]> {
    if (!isSupabaseConfigured || !supabase) return [];

    let query = supabase
      .from('ptp_attendance_records')
      .select(
        `
        id,
        event_id,
        session_id,
        participant_id,
        marked_at,
        marked_by_email,
        source,
        state,
        correction_reason,
        corrected_at,
        session:ptp_attendance_sessions(name),
        participant:participants(name, roll_no, email)
      `,
      )
      .eq('event_id', eventId)
      .order('marked_at', { ascending: false });

    if (sessionId) {
      query = query.eq('session_id', sessionId);
    }

    const { data: records, error } = await query;
    if (error || !records) return [];

    const { data: teamLinks } = await supabase
      .from('team_members')
      .select('participant_id, team:teams(name, code)');

    const teamByParticipant = new Map<string, { name: string; code: string }>();
    if (Array.isArray(teamLinks)) {
      for (const link of teamLinks as Array<{
        participant_id: string;
        team: { name: string; code: string } | { name: string; code: string }[] | null;
      }>) {
        const teamObj = Array.isArray(link.team) ? link.team[0] : link.team;
        if (teamObj) {
          teamByParticipant.set(link.participant_id, teamObj);
        }
      }
    }

    return records.map((row: Record<string, unknown>) => {
      const sessionRel = row.session as { name?: string } | { name?: string }[] | null;
      const sessionObj = Array.isArray(sessionRel) ? sessionRel[0] : sessionRel;
      const participantRel = row.participant as
        | { name?: string; roll_no?: string; email?: string }
        | { name?: string; roll_no?: string; email?: string }[]
        | null;
      const participantObj = Array.isArray(participantRel) ? participantRel[0] : participantRel;
      const participantId = String(row.participant_id ?? '');
      const team = teamByParticipant.get(participantId);

      return {
        id: String(row.id),
        event_id: String(row.event_id),
        session_id: String(row.session_id),
        session_name: sessionObj?.name ?? 'Session',
        participant_id: participantId,
        participant_name: participantObj?.name ?? 'Participant',
        roll_no: participantObj?.roll_no ?? '—',
        email: participantObj?.email ?? '',
        team_name: team?.name ?? null,
        team_code: team?.code ?? null,
        marked_at: String(row.marked_at),
        marked_by_email: String(row.marked_by_email ?? ''),
        source: (row.source === 'manual' ? 'manual' : 'qr') as 'qr' | 'manual',
        state: (row.state === 'revoked' ? 'revoked' : 'present') as 'present' | 'revoked',
        correction_reason: (row.correction_reason as string | null) ?? null,
        corrected_at: (row.corrected_at as string | null) ?? null,
      };
    }).filter((r) => Boolean(r.team_name));
  },

  async resolveTeamQr(
    sessionId: string,
    payload: string,
    eventId = DEFAULT_EVENT_ID,
  ): Promise<
    | {
        ok: true;
        teamId: string;
        teamName: string;
        teamCode: string;
        totalMembers: number;
        alreadyEnteredCount: number;
        allEntered: boolean;
      }
    | AttendanceApiError
  > {
    const parsed = parseTeamQrPayload(payload);
    if (!parsed.valid) {
      return { ok: false, code: 'INVALID_QR', error: 'Invalid team QR payload.' };
    }
    if (!isSupabaseConfigured || !supabase) return notConfigured();
    let { data, error } = await supabase.rpc('ptp_resolve_team_qr', {
      p_session_id: sessionId,
      p_team_code: parsed.teamCode,
      p_event_id: eventId,
    });
    if (!error && (data as AttendanceApiError | null)?.code === 'SESSION_CLOSED') {
      await this.manageSession({ action: 'open', sessionId, eventId });
      ({ data, error } = await supabase.rpc('ptp_resolve_team_qr', {
        p_session_id: sessionId,
        p_team_code: parsed.teamCode,
        p_event_id: eventId,
      }));
    }
    if (error) return { ok: false, code: 'TEMPORARY_FAILURE', error: error.message };
    return data as
      | {
          ok: true;
          teamId: string;
          teamName: string;
          teamCode: string;
          totalMembers: number;
          alreadyEnteredCount: number;
          allEntered: boolean;
        }
      | AttendanceApiError;
  },

  async markTeamEntryByQr(
    sessionId: string,
    payload: string,
    eventId = DEFAULT_EVENT_ID,
  ): Promise<
    | {
        ok: true;
        teamName: string;
        teamCode: string;
        markedCount: number;
        alreadyMarkedCount: number;
        totalMembers: number;
      }
    | AttendanceApiError
  > {
    const parsed = parseTeamQrPayload(payload);
    if (!parsed.valid) {
      return { ok: false, code: 'INVALID_QR', error: 'Invalid team QR payload.' };
    }
    if (!isSupabaseConfigured || !supabase) return notConfigured();
    let { data, error } = await supabase.rpc('ptp_mark_team_entry_by_qr', {
      p_session_id: sessionId,
      p_team_code: parsed.teamCode,
      p_event_id: eventId,
    });
    if (!error && (data as AttendanceApiError | null)?.code === 'SESSION_CLOSED') {
      await this.manageSession({ action: 'open', sessionId, eventId });
      ({ data, error } = await supabase.rpc('ptp_mark_team_entry_by_qr', {
        p_session_id: sessionId,
        p_team_code: parsed.teamCode,
        p_event_id: eventId,
      }));
    }
    if (error) return { ok: false, code: 'TEMPORARY_FAILURE', error: error.message };
    return data as
      | {
          ok: true;
          teamName: string;
          teamCode: string;
          markedCount: number;
          alreadyMarkedCount: number;
          totalMembers: number;
        }
      | AttendanceApiError;
  },

  async searchParticipants(queryText: string): Promise<AttendanceParticipantOption[]> {
    if (!isSupabaseConfigured || !supabase) return [];
    const q = queryText.trim();
    let req = supabase
      .from('participants')
      .select('id, name, roll_no, email, id_card_status')
      .eq('role', 'participant')
      .limit(12);

    if (q.length > 0) {
      req = req.or(`name.ilike.%${q}%,roll_no.ilike.%${q}%,email.ilike.%${q}%`);
    }

    const { data, error } = await req;
    if (error || !data) return [];
    return data as AttendanceParticipantOption[];
  },
};
