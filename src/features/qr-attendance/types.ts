export type AttendanceErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'INVALID_QR'
  | 'EXPIRED_QR'
  | 'SESSION_CLOSED'
  | 'NOT_REGISTERED'
  | 'ALREADY_MARKED'
  | 'CONFLICT'
  | 'INVALID_INPUT'
  | 'RATE_LIMITED'
  | 'TEMPORARY_FAILURE'
  | 'SUPABASE_NOT_CONFIGURED';

export type SessionState = 'draft' | 'open' | 'closed';

export interface AttendanceSession {
  id: string;
  event_id: string;
  name: string;
  opens_at: string;
  closes_at: string;
  state: SessionState;
  created_at: string;
}

export interface ParticipantSessionStatus {
  sessionId: string;
  name: string;
  opensAt: string;
  closesAt: string;
  sessionState: SessionState;
  checkedIn: boolean;
  markedAt: string | null;
  source: 'qr' | 'manual' | null;
}

export interface MintTokenResponse {
  ok: true;
  payload: string;
  expiresAt: string;
  ttlSeconds: number;
  participantId: string;
}

export interface ResolveQrResponse {
  ok: true;
  registrationId: string;
  displayName: string;
  rollNo: string;
  branchSection: string;
  teamName: string | null;
  teamCode: string | null;
  alreadyMarked: boolean;
  markedAt: string | null;
}

export interface MarkAttendanceResponse {
  ok: true;
  status: 'marked' | 'already_marked';
  markedAt: string;
  recordId: string;
  participant: {
    id: string;
    name: string;
    rollNo: string;
  };
}

export interface AttendanceApiError {
  ok: false;
  code: AttendanceErrorCode;
  error: string;
}

export interface AttendanceRecordRow {
  id: string;
  event_id: string;
  session_id: string;
  session_name: string;
  participant_id: string;
  participant_name: string;
  roll_no: string;
  email: string;
  team_name: string | null;
  team_code: string | null;
  marked_at: string;
  marked_by_email: string;
  source: 'qr' | 'manual';
  state: 'present' | 'revoked';
  correction_reason: string | null;
  corrected_at: string | null;
}

export interface AttendanceParticipantOption {
  id: string;
  name: string;
  roll_no: string;
  email: string;
  id_card_status: string;
}
