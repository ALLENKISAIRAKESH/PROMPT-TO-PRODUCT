import { certSupabase } from '../lib/certSupabase';
import type {
  Evaluation,
  EvaluationCriterion,
  Judge,
  Submission,
  WinnersState,
} from '../types/admin';

export interface WinnerMemberInfo {
  name: string;
  rollNo: string;
  role: string;
  branch: string;
  section: string;
  email: string;
  phone: string;
}

export interface WinnerPodiumEntry {
  place: 1 | 2 | 3;
  badge: string;
  label: string;
  teamId: string;
  teamCode: string;
  teamName: string;
  room: string;
  score: number;
  maxScore: number;
  projectTitle: string;
  problemStatement: string;
  technologies: string;
  githubUrl: string;
  demoUrl: string;
  pptUrl: string;
  screenshotsUrl: string;
  loginCredentials?: {
    loginId: string;
    password: string;
  };
  members: WinnerMemberInfo[];
}

export interface WinnersPortalBundle {
  published: boolean;
  published_at: string | null;
  overall: WinnersState['overall'];
  track_winners: Record<string, string | null>;
  podium: WinnerPodiumEntry[];
}

export interface EvaluationsPortalBundle {
  criteria: EvaluationCriterion[];
  judges: Judge[];
  submissions: Submission[];
  evaluations: Evaluation[];
}

export async function fetchEvaluationsBundle(): Promise<EvaluationsPortalBundle | null> {
  try {
    const { data, error } = await certSupabase
      .from('cert_portal_settings')
      .select('enabled_team_codes')
      .eq('id', 'evaluations_2026')
      .maybeSingle();

    if (error || !data || !data.enabled_team_codes) return null;
    const raw = data.enabled_team_codes as Partial<EvaluationsPortalBundle>;
    if (!Array.isArray(raw.submissions) && !Array.isArray(raw.evaluations)) return null;

    return {
      criteria: Array.isArray(raw.criteria) ? raw.criteria : [],
      judges: Array.isArray(raw.judges) ? raw.judges : [],
      submissions: Array.isArray(raw.submissions) ? raw.submissions : [],
      evaluations: Array.isArray(raw.evaluations) ? raw.evaluations : [],
    };
  } catch {
    return null;
  }
}

export async function fetchWinnersPortalState(): Promise<WinnersPortalBundle | null> {
  try {
    const { data, error } = await certSupabase
      .from('cert_portal_settings')
      .select('enabled_team_codes')
      .eq('id', 'winners_2026')
      .maybeSingle();

    if (error || !data || !data.enabled_team_codes) return null;
    const raw = data.enabled_team_codes as Partial<WinnersPortalBundle>;
    return {
      published: Boolean(raw.published),
      published_at: raw.published_at ?? null,
      overall: raw.overall ?? {
        first_team_id: null,
        second_team_id: null,
        third_team_id: null,
      },
      track_winners: raw.track_winners ?? {},
      podium: Array.isArray(raw.podium) ? raw.podium : [],
    };
  } catch {
    return null;
  }
}

export async function saveWinnersPortalState(
  nextState: WinnersPortalBundle,
): Promise<{ ok: boolean; error?: string }> {
  const { data: sessionData } = await certSupabase.auth.getSession();
  if (!sessionData.session?.user) {
    return {
      ok: false,
      error: 'Sign in to the Certificates/Winners Cloud panel first to publish live.',
    };
  }

  const { error } = await certSupabase.from('cert_portal_settings').upsert(
    {
      id: 'winners_2026',
      enabled_team_codes: nextState as unknown as string[],
      issue_date: 'Dec 24, 2026',
      event_name: 'Prompt to Product',
      category: 'Winners',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function saveEvaluationsPortalBundle(
  nextBundle: EvaluationsPortalBundle,
): Promise<{ ok: boolean; error?: string }> {
  const { data: sessionData } = await certSupabase.auth.getSession();
  if (!sessionData.session?.user) {
    return { ok: false, error: 'Not signed in to certSupabase.' };
  }

  const { error } = await certSupabase.from('cert_portal_settings').upsert(
    {
      id: 'evaluations_2026',
      enabled_team_codes: nextBundle as unknown as string[],
      issue_date: 'Dec 24, 2026',
      event_name: 'Prompt to Product',
      category: 'Evaluations',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export function verifyWinnerMemberCredentials(
  bundle: WinnersPortalBundle,
  teamCodeInput: string,
  rollNoInput: string,
): { entry: WinnerPodiumEntry; member: WinnerMemberInfo } | null {
  const normTeam = teamCodeInput.trim().toUpperCase();
  const normRoll = rollNoInput.trim().toUpperCase();
  if (!normTeam || !normRoll) return null;

  const entry = bundle.podium.find(
    (p) => p.teamCode.trim().toUpperCase() === normTeam,
  );
  if (!entry) return null;

  const member = entry.members.find(
    (m) => m.rollNo.trim().toUpperCase() === normRoll,
  );
  if (!member) return null;

  return { entry, member };
}

export async function authenticateWinnerTeamLogin(
  loginInput: string,
  passwordInput: string,
): Promise<WinnerPodiumEntry | null> {
  const normLogin = loginInput.trim().toLowerCase();
  const trimmedPw = passwordInput.trim();
  if (!normLogin || !trimmedPw) return null;

  const bundle = await fetchWinnersPortalState();
  if (!bundle || !Array.isArray(bundle.podium)) return null;

  const match = bundle.podium.find((entry) => {
    const creds = entry.loginCredentials;
    if (!creds || !creds.password) return false;
    const teamLeadEmail =
      entry.members.find((m) => m.role === 'Team Lead')?.email?.trim().toLowerCase() ?? '';
    const idMatches =
      creds.loginId.trim().toLowerCase() === normLogin ||
      (teamLeadEmail !== '' && teamLeadEmail === normLogin) ||
      entry.teamCode.trim().toLowerCase() === normLogin;
    return idMatches && creds.password === trimmedPw;
  });

  return match ?? null;
}

export async function saveWinnerCredentials(
  updates: Record<string, { loginId: string; password: string }>,
): Promise<{ ok: boolean; error?: string }> {
  const bundle = await fetchWinnersPortalState();
  if (!bundle) {
    return { ok: false, error: 'Could not load winners_2026 state.' };
  }
  const nextPodium = bundle.podium.map((entry) => {
    const u = updates[entry.teamCode];
    if (!u) return entry;
    return {
      ...entry,
      loginCredentials: {
        loginId: u.loginId.trim(),
        password: u.password.trim(),
      },
    };
  });
  return saveWinnersPortalState({
    ...bundle,
    podium: nextPodium,
  });
}
