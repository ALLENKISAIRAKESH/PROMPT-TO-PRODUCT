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
  const makeShot = (title: string, c1: string, c2: string) =>
    `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="960" height="540" fill="#09090b"/><rect x="36" y="36" width="888" height="468" rx="20" fill="url(#g)" fill-opacity="0.22" stroke="${c1}" stroke-opacity="0.5"/><text x="64" y="110" fill="#ffffff" font-family="system-ui,sans-serif" font-size="34" font-weight="700">${title}</text><text x="64" y="150" fill="#a1a1aa" font-family="system-ui,sans-serif" font-size="18">Live Hackathon Prototype Preview</text><rect x="64" y="190" width="380" height="240" rx="14" fill="#18181b" stroke="#27272a"/><rect x="468" y="190" width="424" height="110" rx="14" fill="#18181b" stroke="#27272a"/><rect x="468" y="320" width="424" height="110" rx="14" fill="#18181b" stroke="#27272a"/></svg>`,
    )}`;

  const participantSeeds: Array<[string, string, string, string]> = [
    ['Aarav Patel', 'aarav.patel@college.edu', '22CS101', 'CSE'],
    ['Diya Nair', 'diya.nair@college.edu', '22CS102', 'CSE'],
    ['Karthik Rao', 'karthik.rao@college.edu', '22IT103', 'IT'],
    ['Meera Iyer', 'meera.iyer@college.edu', '22EC104', 'ECE'],
    ['Rohan Mehta', 'rohan.mehta@college.edu', '22CS105', 'CSE'],
    ['Sanya Verma', 'sanya.verma@college.edu', '22CS106', 'CSE'],
    ['Vikram Joshi', 'vikram.joshi@college.edu', '22IT107', 'IT'],
    ['Ananya Das', 'ananya.das@college.edu', '22AI108', 'AI & DS'],
    ['Kabir Malhotra', 'kabir.m@college.edu', '22CS109', 'CSE'],
    ['Neha Kulkarni', 'neha.k@college.edu', '22IT110', 'IT'],
    ['Arjun Reddy', 'arjun.r@college.edu', '22EC111', 'ECE'],
    ['Pooja Nair', 'pooja.n@college.edu', '22CS112', 'CSE'],
    ['Siddharth Roy', 'sid.roy@college.edu', '22AI113', 'AI & DS'],
    ['Ishita Sen', 'ishita.sen@college.edu', '22CS114', 'CSE'],
    ['Devansh Gupta', 'devansh.g@college.edu', '22IT115', 'IT'],
    ['Riya Kapoor', 'riya.k@college.edu', '22CS116', 'CSE'],
    ['Aditya Menon', 'aditya.m@college.edu', '22EC117', 'ECE'],
    ['Tanvi Sharma', 'tanvi.s@college.edu', '22AI118', 'AI & DS'],
    ['Nikhil Bansal', 'nikhil.b@college.edu', '22CS119', 'CSE'],
    ['Kavya Krishnan', 'kavya.k@college.edu', '22IT120', 'IT'],
    ['Pranav Desai', 'pranav.d@college.edu', '22CS121', 'CSE'],
    ['Shreya Bose', 'shreya.b@college.edu', '22AI122', 'AI & DS'],
    ['Harsh Vardhan', 'harsh.v@college.edu', '22EC123', 'ECE'],
    ['Zoya Khan', 'zoya.khan@college.edu', '22CS124', 'CSE'],
  ];

  const participants: Participant[] = participantSeeds.map(([name, email, roll_no, dept], i) => ({
    id: `p-${i + 1}`,
    name,
    email,
    college: `Institute of Technology (${dept})`,
    branch: dept,
    roll_no,
    phone: `+91 98${String(10000000 + i * 13791).slice(0, 8)}`,
    qr_code: `HS-${roll_no}-${String(1000 + i * 7)}`,
    id_card_status: 'generated',
    avatar_url: null,
    created_at: minutesAgo(360 - i * 10),
  }));

  const problem_statements: ProblemStatement[] = [
    {
      id: 'ps-1',
      code: 'PS-01',
      title: 'Autonomous Incident Triage Copilot',
      description: 'Build an AI agent that ingests live application logs, clusters anomalies, and drafts root-cause summaries.',
      domain: 'AI & Automation',
      max_teams: 2,
      is_published: true,
      created_at: minutesAgo(420),
    },
    {
      id: 'ps-2',
      code: 'PS-02',
      title: 'Multimodal Campus Accessibility Assistant',
      description: 'Real-time voice, sign, and visual navigation helper for students across campus buildings.',
      domain: 'AI & Automation',
      max_teams: 3,
      is_published: true,
      created_at: minutesAgo(415),
    },
    {
      id: 'ps-3',
      code: 'PS-03',
      title: 'Instant Micro-Invoice & UPI Escrow',
      description: 'Zero-friction milestone escrow and automated GST-ready invoicing for student freelancers.',
      domain: 'FinTech & Web3',
      max_teams: 1,
      is_published: true,
      created_at: minutesAgo(410),
    },
    {
      id: 'ps-4',
      code: 'PS-04',
      title: 'Offline-First Rural Vitals & Triage Sync',
      description: 'Edge-cached patient intake and risk scoring that syncs automatically over intermittent 2G/3G.',
      domain: 'HealthTech & Bio',
      max_teams: 3,
      is_published: true,
      created_at: minutesAgo(405),
    },
    {
      id: 'ps-5',
      code: 'PS-05',
      title: 'Smart Medication Adherence & Drug Interaction Guard',
      description: 'OCR prescription scanner that flags harmful interactions and schedules localized reminders.',
      domain: 'HealthTech & Bio',
      max_teams: 2,
      is_published: true,
      created_at: minutesAgo(400),
    },
  ];

  const teamDefs: Array<{
    id: string;
    name: string;
    code: string;
    psId: string;
    minsAgo: number;
  }> = [
    { id: 'team-1', name: 'Neural Ninjas', code: 'HS-4102', psId: 'ps-1', minsAgo: 260 },
    { id: 'team-2', name: 'Prompt Crafters', code: 'HS-4209', psId: 'ps-1', minsAgo: 210 },
    { id: 'team-3', name: 'Vector Vanguards', code: 'HS-4315', psId: 'ps-2', minsAgo: 170 },
    { id: 'team-4', name: 'Beacon Guild', code: 'HS-4488', psId: 'ps-2', minsAgo: 120 },
    { id: 'team-5', name: 'LedgerPulse', code: 'HS-4521', psId: 'ps-3', minsAgo: 85 },
    { id: 'team-6', name: 'CareSync Labs', code: 'HS-4690', psId: 'ps-4', minsAgo: 45 },
  ];

  const teams: Team[] = teamDefs.map((t, idx) => ({
    id: t.id,
    name: t.name,
    code: t.code,
    leader_id: `p-${idx * 4 + 1}`,
    problem_statement_id: t.psId,
    created_at: minutesAgo(t.minsAgo + 25),
  }));

  const team_members: TeamMember[] = [];
  teamDefs.forEach((t, tIdx) => {
    for (let m = 0; m < 4; m++) {
      const pId = `p-${tIdx * 4 + m + 1}`;
      team_members.push({
        id: `tm-${tIdx * 4 + m + 1}`,
        team_id: t.id,
        participant_id: pId,
        role: m === 0 ? 'leader' : 'member',
        joined_at: minutesAgo(t.minsAgo + 20 - m),
      });
    }
  });

  const problem_statement_selections: ProblemStatementSelection[] = teamDefs.map((t, idx) => ({
    id: `pss-${idx + 1}`,
    team_id: t.id,
    problem_statement_id: t.psId,
    selected_at: minutesAgo(t.minsAgo),
  }));

  const attendance: AttendanceRecord[] = participants.slice(0, 20).map((p, i) => ({
    id: `att-${i + 1}`,
    participant_id: p.id,
    marked_at: minutesAgo(290 - i * 4),
    method: i % 4 === 0 ? 'manual' : 'qr',
    marked_by: 'admin@pixelhacks.dev',
  }));

  const hackathon_timer: HackathonTimerState = {
    id: 'timer-main',
    status: 'running',
    start_time: minutesAgo(180),
    duration_seconds: 6 * 3600,
    remaining_seconds_at_pause: null,
    checkpoint_interval_minutes: 30,
    announcement: 'Mid-hackathon checkpoint in 15 minutes — ensure your GitHub repo is public!',
    announcement_updated_at: minutesAgo(20),
    updated_at: minutesAgo(20),
  };

  const submissions: Submission[] = [
    {
      id: 'sub-1',
      team_id: 'team-1',
      problem_statement_id: 'ps-1',
      project_title: 'OpsSentinel AI',
      tagline: 'Zero-latency log clustering and root-cause copilot for Kubernetes.',
      github_url: 'https://github.com/pixelhacks-demo/opssentinel-ai',
      screenshot_url: makeShot('OpsSentinel AI', '#6366f1', '#06b6d4'),
      video_url: 'https://drive.google.com/file/d/demo-opssentinel/view',
      submitted_at: minutesAgo(35),
      is_late: false,
    },
    {
      id: 'sub-2',
      team_id: 'team-2',
      problem_statement_id: 'ps-1',
      project_title: 'TraceMind',
      tagline: 'Automated incident postmortems from OpenTelemetry traces.',
      github_url: 'https://github.com/pixelhacks-demo/tracemind',
      screenshot_url: makeShot('TraceMind', '#8b5cf6', '#ec4899'),
      video_url: 'https://drive.google.com/file/d/demo-tracemind/view',
      submitted_at: minutesAgo(28),
      is_late: false,
    },
    {
      id: 'sub-3',
      team_id: 'team-3',
      problem_statement_id: 'ps-2',
      project_title: 'CampusLens',
      tagline: 'Voice-guided indoor navigation and live sign-language captions.',
      github_url: 'https://github.com/pixelhacks-demo/campus-lens',
      screenshot_url: makeShot('CampusLens', '#10b981', '#06b6d4'),
      video_url: 'https://drive.google.com/file/d/demo-campuslens/view',
      submitted_at: minutesAgo(22),
      is_late: false,
    },
    {
      id: 'sub-4',
      team_id: 'team-4',
      problem_statement_id: 'ps-2',
      project_title: 'EchoWay',
      tagline: 'Haptic and audio wayfinding assistant for university libraries.',
      github_url: 'https://github.com/pixelhacks-demo/echoway',
      screenshot_url: makeShot('EchoWay', '#0ea5e9', '#6366f1'),
      video_url: 'https://drive.google.com/file/d/demo-echoway/view',
      submitted_at: minutesAgo(15),
      is_late: false,
    },
    {
      id: 'sub-5',
      team_id: 'team-5',
      problem_statement_id: 'ps-3',
      project_title: 'EscrowFlow',
      tagline: 'Programmable UPI milestone escrow with instant GST invoices.',
      github_url: 'https://github.com/pixelhacks-demo/escrowflow',
      screenshot_url: makeShot('EscrowFlow', '#f59e0b', '#ef4444'),
      video_url: 'https://drive.google.com/file/d/demo-escrowflow/view',
      submitted_at: minutesAgo(4),
      is_late: true,
    },
  ];

  const judges: Judge[] = [
    {
      id: 'judge-1',
      name: 'Dr. Ananya Sharma',
      email: 'ananya.sharma@judges.dev',
      expertise: 'AI & Systems',
      avatar_color: '#6366f1',
    },
    {
      id: 'judge-2',
      name: 'Rohan Kulkarni',
      email: 'rohan.k@judges.dev',
      expertise: 'FinTech & Product',
      avatar_color: '#06b6d4',
    },
    {
      id: 'judge-3',
      name: 'Maya Lin',
      email: 'maya.lin@judges.dev',
      expertise: 'UI/UX & Accessibility',
      avatar_color: '#10b981',
    },
  ];

  const evaluations: Evaluation[] = [
    {
      id: 'ev-1',
      team_id: 'team-1',
      judge_id: 'judge-1',
      scores: { c1: 9, c2: 9, c3: 8, c4: 9, c5: 10 },
      total_score: 45,
      comments: 'Impressive live trace clustering and clean fallback handling.',
      evaluated_at: minutesAgo(18),
    },
    {
      id: 'ev-2',
      team_id: 'team-1',
      judge_id: 'judge-3',
      scores: { c1: 9, c2: 8, c3: 9, c4: 8, c5: 9 },
      total_score: 43,
      comments: 'Polished dark UI and clear incident timeline.',
      evaluated_at: minutesAgo(14),
    },
    {
      id: 'ev-3',
      team_id: 'team-2',
      judge_id: 'judge-1',
      scores: { c1: 8, c2: 8, c3: 8, c4: 8, c5: 9 },
      total_score: 41,
      comments: 'Solid OpenTelemetry integration and crisp pitch.',
      evaluated_at: minutesAgo(12),
    },
    {
      id: 'ev-4',
      team_id: 'team-3',
      judge_id: 'judge-3',
      scores: { c1: 9, c2: 7, c3: 10, c4: 9, c5: 9 },
      total_score: 44,
      comments: 'Best-in-class accessibility UX and responsive voice cues.',
      evaluated_at: minutesAgo(9),
    },
  ];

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
      subject: 'PixelHacks 2026 Results Are Out! 🎉',
      body: `Congratulations {{name}} and Team {{team_name}}!\n\nThank you for shipping incredible projects in just 6 hours at {{venue}}.\n\nThe official winners and track awards are now live on the PixelHacks portal.\n\nKeep building,\n— PixelHacks Organizing Committee`,
      placeholders: ['{{name}}', '{{team_name}}', '{{venue}}'],
      updated_at: minutesAgo(60),
    },
  ];

  const settings: HackathonSettings = {
    id: 'settings-main',
    hackathon_name: 'PixelHacks 2026',
    event_date: '2026-12-12',
    venue: 'Main Innovation Auditorium, Block C',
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
