// Domain types aligned with the PixelHacks Supabase schema:
// participants, teams, team_members, problem_statements, attendance,
// hackathon_timer, submissions, evaluations, judges, email_templates, settings

export type IdCardStatus = 'generated' | 'pending' | 'revoked';
export type AttendanceStatus = 'present' | 'absent';
export type SubmissionStatus = 'submitted' | 'pending';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'ended';
export type CheckpointInterval = number;

export interface Participant {
  id: string;
  name: string;
  email: string;
  college: string;
  branch?: string;
  roll_no: string;
  phone: string;
  qr_code: string;
  id_card_status: IdCardStatus;
  avatar_url?: string | null;
  created_at: string;
}

export interface Team {
  id: string;
  name: string;
  code: string;
  leader_id: string;
  problem_statement_id: string | null;
  is_formed?: boolean;
  created_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  participant_id: string;
  role: 'leader' | 'member';
  joined_at: string;
}

export interface ProblemStatement {
  id: string;
  code: string;
  title: string;
  description: string;
  domain: string;
  max_teams: number;
  is_published: boolean;
  created_at: string;
}

export interface ProblemStatementSelection {
  id: string;
  team_id: string;
  problem_statement_id: string;
  selected_at: string;
}

export interface AttendanceRecord {
  id: string;
  participant_id: string;
  marked_at: string;
  method: 'qr' | 'manual';
  marked_by: string;
}

export interface ManualCheckpoint {
  id: string;
  label: string;
  at_minutes: number;
  reached: boolean;
}

export interface HackathonTimerState {
  id: string;
  status: TimerStatus;
  start_time: string | null; // ISO timestamp when current/last run started
  duration_seconds: number; // default 6 hours = 21600
  remaining_seconds_at_pause: number | null;
  checkpoint_interval_minutes: CheckpointInterval;
  manual_checkpoints?: ManualCheckpoint[];
  announcement: string;
  announcement_updated_at: string | null;
  attendance_frozen?: boolean;
  submissions_frozen?: boolean;
  committee_visible?: boolean;
  admin_submissions_locked?: boolean;
  team_edit_locked?: boolean;
  registration_closed?: boolean;
  updated_at: string;
}

export interface Submission {
  id: string;
  team_id: string;
  problem_statement_id: string | null;
  project_title: string;
  tagline: string;
  github_url: string;
  screenshot_url: string;
  video_url: string;
  submitted_at: string;
  is_late: boolean;
}

export interface EvaluationCriterion {
  id: string;
  name: string;
  description: string;
  max_score: number;
  weight: number;
}

export interface Judge {
  id: string;
  name: string;
  email: string;
  expertise: string;
  avatar_color: string;
}

export interface Evaluation {
  id: string;
  team_id: string;
  judge_id: string;
  scores: Record<string, number>; // criterion_id -> 0..10
  total_score: number;
  comments: string;
  evaluated_at: string;
}

export type EmailTemplateCategory =
  | 'registration_confirmation'
  | 'team_formation'
  | 'problem_announcement'
  | 'reminder'
  | 'results';

export interface EmailTemplate {
  id: string;
  key: EmailTemplateCategory;
  name: string;
  subject: string;
  body: string;
  placeholders: string[];
  updated_at: string;
}

export interface AdminAccount {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'organizer' | 'volunteer';
  added_at: string;
}

export interface HackathonSettings {
  id: string;
  hackathon_name: string;
  event_date: string;
  venue: string;
  min_team_size: number;
  max_team_size: number;
  registration_open: boolean;
  attendance_optional: boolean;
  results_published: boolean;
  evaluation_criteria: EvaluationCriterion[];
  admin_accounts: AdminAccount[];
  updated_at: string;
}

export interface WinnerEntry {
  rank: '1st' | '2nd' | '3rd' | 'track';
  track_name?: string;
  team_id: string;
  citation?: string;
}

export interface WinnersState {
  overall: {
    first_team_id: string | null;
    second_team_id: string | null;
    third_team_id: string | null;
  };
  track_winners: Record<string, string | null>; // domain -> team_id
  published: boolean;
  published_at: string | null;
}

export interface ActivityFeedItem {
  id: string;
  type: 'registration' | 'team_created' | 'submission' | 'attendance' | 'evaluation';
  title: string;
  description: string;
  timestamp: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  allowed_routes?: string[] | null;
}

// Hydrated view models for UI consumption
export interface ParticipantView extends Participant {
  team_id: string | null;
  team_name: string | null;
  team_code: string | null;
  team_role: 'leader' | 'member' | null;
  attendance_status: AttendanceStatus;
  checked_in_at: string | null;
}

export interface TeamView extends Team {
  leader: Participant | null;
  members: ParticipantView[];
  member_count: number;
  is_size_valid: boolean;
  problem_statement: ProblemStatement | null;
  submission: Submission | null;
  submission_status: SubmissionStatus;
}

export interface LeaderboardRow {
  team: TeamView;
  submission: Submission | null;
  evaluations: Evaluation[];
  judge_count: number;
  average_score: number; // out of 50 (or sum of max scores)
  criterion_averages: Record<string, number>;
}
