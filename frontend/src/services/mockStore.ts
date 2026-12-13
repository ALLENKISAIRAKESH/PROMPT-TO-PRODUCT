import type {
  ActivityFeedItem,
  AttendanceRecord,
  EmailTemplate,
  Evaluation,
  HackathonSettings,
  HackathonTimerState,
  Judge,
  Participant,
  ProblemStatement,
  ProblemStatementSelection,
  Submission,
  Team,
  TeamMember,
  WinnersState,
} from '../types/admin';

const STORAGE_KEY = 'pixelhacks_admin_store_v3';

export interface MockDatabase {
  participants: Participant[];
  teams: Team[];
  team_members: TeamMember[];
  problem_statements: ProblemStatement[];
  problem_statement_selections: ProblemStatementSelection[];
  attendance: AttendanceRecord[];
  hackathon_timer: HackathonTimerState;
  submissions: Submission[];
  judges: Judge[];
  evaluations: Evaluation[];
  email_templates: EmailTemplate[];
  settings: HackathonSettings;
  winners: WinnersState;
  activities: ActivityFeedItem[];
}

function minutesAgo(mins: number): string {
  return new Date(Date.now() - mins * 60_000).toISOString();
}

export function createInitialMockDatabase(): MockDatabase {
  const participants: Participant[] = [];
  const problem_statements: ProblemStatement[] = [];
  const teams: Team[] = [];
  const team_members: TeamMember[] = [];
  const problem_statement_selections: ProblemStatementSelection[] = [];
  const attendance: AttendanceRecord[] = [];

  const hackathon_timer: HackathonTimerState = {
    id: 'timer-main',
    status: 'idle',
    start_time: null,
    duration_seconds: 6 * 3600,
    remaining_seconds_at_pause: 6 * 3600,
    checkpoint_interval_minutes: 30,
    announcement: '',
    announcement_updated_at: null,
    committee_visible: true,
    updated_at: new Date().toISOString(),
  };

  const submissions: Submission[] = [];
  const judges: Judge[] = [];
  const evaluations: Evaluation[] = [];

  const email_templates: EmailTemplate[] = [
    {
      id: 'et-1',
      key: 'registration_confirmation',
      name: 'Registration Confirmation',
      subject: 'Welcome to PixelHacks 2026, {{name}}! Your QR Pass is Ready',
      body: `Hi {{name}},\n\nYour registration for PixelHacks 2026 (6-Hour Campus Hackathon) is confirmed!\n\nRoll No: {{roll_no}}\nCollege: {{college}}\n\nNext steps:\n1. Create or join a team (4–6 members) using your portal.\n2. Download your QR ID card for venue check-in.\n\nSee you at {{venue}}!\n— PixelHacks Organizing Team`,
      placeholders: ['{{name}}', '{{roll_no}}', '{{college}}', '{{venue}}'],
      updated_at: minutesAgo(500),
    },
    {
      id: 'et-2',
      key: 'team_formation',
      name: 'Team Formation Confirmation',
      subject: 'Team {{team_name}} ({{team_code}}) is Locked In!',
      body: `Hey {{name}},\n\nAwesome news — you are now part of team {{team_name}} (Code: {{team_code}}).\n\nTeam Leader: {{leader_name}}\nCurrent Size: {{member_count}} members\n\nRemember to stay between 4 and 6 members before problem selection opens.\n\nHappy hacking!\n— PixelHacks Team`,
      placeholders: ['{{name}}', '{{team_name}}', '{{team_code}}', '{{leader_name}}', '{{member_count}}'],
      updated_at: minutesAgo(450),
    },
    {
      id: 'et-3',
      key: 'problem_announcement',
      name: 'Problem Statement Announcement',
      subject: 'Problem Statements Are Now LIVE for PixelHacks!',
      body: `Hello {{team_name}},\n\nProblem statements are officially unlocked on your PixelHacks dashboard! Head over now to pick your track before slots fill up.\n\nTeam Code: {{team_code}}\nSelected Track Slots: Limited per problem statement.\n\nMay the best build win!\n— PixelHacks Team`,
      placeholders: ['{{team_name}}', '{{team_code}}'],
      updated_at: minutesAgo(300),
    },
    {
      id: 'et-4',
      key: 'reminder',
      name: 'Checkpoint & Submission Reminder',
      subject: '[Action Required] {{time_remaining}} left — Submit {{team_name}} Project',
      body: `Hi {{name}} & Team {{team_name}},\n\nOnly {{time_remaining}} remain on the PixelHacks 6-hour clock!\n\nPlease make sure your submission includes:\n- Public GitHub repository URL\n- High-resolution project screenshot\n- Google Drive demo video link\n\nLate submissions are flagged automatically once the timer hits 00:00:00.\n— PixelHacks Team`,
      placeholders: ['{{name}}', '{{team_name}}', '{{time_remaining}}'],
      updated_at: minutesAgo(120),
    },
    {
      id: 'et-5',
      key: 'results',
      name: 'Winners & Results Announcement',
      subject: 'Prompt to Product 2026 Results Are Out! 🎉',
      body: `Congratulations {{name}} and Team {{team_name}}!\n\nThank you for shipping incredible projects in just 6 hours at {{venue}}.\n\nThe official winners and track awards are now live on the Prompt to Product portal.\n\nKeep building,\n— Prompt to Product Organizing Committee`,
      placeholders: ['{{name}}', '{{team_name}}', '{{venue}}'],
      updated_at: minutesAgo(60),
    },
  ];

  const settings: HackathonSettings = {
    id: 'settings-main',
    hackathon_name: 'Prompt to Product 2026',
    event_date: '2026-12-16',
    venue: 'MLRITM, Hyderabad',
    min_team_size: 4,
    max_team_size: 5,
    registration_open: true,
    attendance_optional: false,
    results_published: false,
    evaluation_criteria: [
      { id: 'c1', name: 'Innovation', description: 'Originality of idea and creative problem-solving approach', max_score: 10, weight: 1 },
      { id: 'c2', name: 'Technical Complexity', description: 'Architecture depth, engineering rigor, and working demo', max_score: 10, weight: 1 },
      { id: 'c3', name: 'UI/UX', description: 'Usability, visual clarity, and polish of the interface', max_score: 10, weight: 1 },
      { id: 'c4', name: 'Presentation', description: 'Clarity of pitch, demo video, and documentation', max_score: 10, weight: 1 },
      { id: 'c5', name: 'Relevance', description: 'Alignment with the chosen problem statement and real-world impact', max_score: 10, weight: 1 },
    ],
    admin_accounts: [],
    updated_at: new Date().toISOString(),
  };

  const winners: WinnersState = {
    overall: {
      first_team_id: null,
      second_team_id: null,
      third_team_id: null,
    },
    track_winners: {},
    published: false,
    published_at: null,
  };

  const activities: ActivityFeedItem[] = [];

  return {
    participants,
    teams,
    team_members,
    problem_statements,
    problem_statement_selections,
    attendance,
    hackathon_timer,
    submissions,
    judges,
    evaluations,
    email_templates,
    settings,
    winners,
    activities,
  };
}

type Listener = () => void;
const listeners = new Set<Listener>();

function loadFromStorage(): MockDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialMockDatabase();
    const parsed = JSON.parse(raw) as MockDatabase;
    if (!parsed || !Array.isArray(parsed.participants) || !parsed.hackathon_timer) {
      return createInitialMockDatabase();
    }
    if (!Array.isArray(parsed.problem_statement_selections)) {
      parsed.problem_statement_selections = [];
    }
    return parsed;
  } catch {
    return createInitialMockDatabase();
  }
}

let dbCache: MockDatabase = loadFromStorage();

export function getMockDb(): MockDatabase {
  return dbCache;
}

export function updateMockDb(updater: (draft: MockDatabase) => void): MockDatabase {
  const clone = structuredClone(dbCache);
  updater(clone);
  dbCache = clone;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dbCache));
  } catch {
    // ignore storage quota errors
  }
  listeners.forEach((fn) => fn());
  return dbCache;
}

export function resetMockDb(): MockDatabase {
  dbCache = createInitialMockDatabase();
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dbCache));
  } catch {
    // ignore
  }
  listeners.forEach((fn) => fn());
  return dbCache;
}

export function subscribeMockDb(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function pushActivity(
  draft: MockDatabase,
  item: Omit<ActivityFeedItem, 'id' | 'timestamp'>,
): void {
  draft.activities.unshift({
    ...item,
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  });
  draft.activities = draft.activities.slice(0, 30);
}
