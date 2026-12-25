import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { ProtectedAdminRoute } from './components/ProtectedAdminRoute';
import { RoleDashboard } from './components/RoleDashboard';
import { Tracks } from './components/Tracks';
import ScrollTimeline, { type Milestone } from './components/ui/scroll-timeline';
import Team01 from './components/ui/team-01';
import { ToastProvider } from './components/ui/toast';
import { isSupabaseConfigured } from './lib/supabase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { participantAuthService } from './services/participantAuthService';
import { userTeamService } from './services/userTeamService';
import { type ManualMemberPayload } from './components/dashboard/UserTeamSection';
import { UserDashboard } from './components/UserDashboard';
import { findMemberConflict, findTeamForParticipant } from './utils/teamAccess';
import { AdminAuthProvider, useAdminAuth } from './contexts/AdminAuthContext';
import { ThemeProvider as AdminThemeProvider } from './contexts/ThemeContext';
import { TimerProvider, useHackathonTimer } from './contexts/TimerContext';
import { AdminLayout } from './layouts/AdminLayout';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { CertificatesPortalPage } from './pages/CertificatesPortalPage';
import { WinnersPortalPage } from './pages/WinnersPortalPage';
import {
  fetchWinnersPortalState,
  type WinnersPortalBundle,
} from './services/winnersPortalService';
import { AttendanceScanPage } from './pages/admin/AttendanceScanPage';
import { CredentialsPage } from './pages/admin/CredentialsPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { ProblemsPage } from './pages/admin/ProblemsPage';
import { SeatingPage } from './pages/admin/SeatingPage';
import { SubmissionsPage } from './pages/admin/SubmissionsPage';
import { TeamsPage } from './pages/admin/TeamsPage';
import { TimerPage } from './pages/admin/TimerPage';
import { WinnersPage } from './pages/admin/WinnersPage';

const AdminCertificateStudio = lazy(() =>
  import('./features/certificates/AdminCertificateStudio').then((m) => ({
    default: m.AdminCertificateStudio,
  })),
);
const PublicVerifyPage = lazy(() =>
  import('./features/credential-verification/PublicVerifyPage').then((m) => ({
    default: m.PublicVerifyPage,
  })),
);
import {
  EVENT_INFO,
  MAX_TEAM_SIZE,
} from './data/hackathonData';
import { settingsService } from './services/settingsService';
import type {
  ApplicationStatus,
  AuthSession,
  HackerApplication,
  RegistrationPayload,
  TeamDetails,
  TeamMember,
} from './types/auth';

const SESSION_STORAGE_KEY = 'hacksphere_auth_session';
const APPLICATIONS_STORAGE_KEY = 'hacksphere_applications_v2';
const TEAMS_STORAGE_KEY = 'hacksphere_teams_v4';
const DASHBOARD_HASH = '#/dashboard';

const EVENT_MILESTONES: Milestone[] = [
  {
    id: 'checkin',
    date: '9:40 AM',
    title: 'Check-in',
    description:
      'Arrive at the venue, verify your QR attendance pass, and settle in with your team.',
    color: '#4285F4',
  },
  {
    id: 'opening',
    date: '10:00 AM',
    title: 'Welcome and Opening',
    description:
      'Opening remarks, event overview, and kickoff for Prompt to Product.',
    color: '#EA4335',
  },
  {
    id: 'allocation',
    date: '11:30 AM',
    title: 'Build Space Allocation',
    description:
      'Teams move to their allocated build spaces and start building.',
    color: '#FBBC05',
  },
  {
    id: 'build-starts',
    date: '11:40 AM',
    title: 'Official Build Starts',
    description:
      'Start ideating, prototyping, and building with AI Studio, Antigravity, and Firebase.',
    color: '#34A853',
  },
  {
    id: 'lunch',
    date: '12:25 PM',
    title: 'Lunch Break',
    description:
      'Take a break for lunch and recharge before the afternoon build sprint.',
    color: '#4285F4',
  },
  {
    id: 'build-resume',
    date: '1:00 PM',
    title: 'Build Resumes',
    description:
      'Resume building, polish your product features, and prepare your final demo.',
    color: '#EA4335',
  },
  {
    id: 'submission',
    date: '3:30 PM',
    title: 'Submission',
    description:
      'Submit your GitHub repository, project summary, and demo proof before the deadline.',
    color: '#FBBC05',
  },
  {
    id: 'results',
    date: 'UPCOMING',
    title: 'Results',
    description:
      'Results will be announced soon.',
    color: '#34A853',
  },
];

type AppPage = 'home' | 'dashboard';

function loadSavedSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.name === 'string' &&
      typeof parsed.email === 'string' &&
      (parsed.role === 'user' || parsed.role === 'admin')
    ) {
      return { name: parsed.name, email: parsed.email, role: parsed.role };
    }
    return null;
  } catch {
    return null;
  }
}

function loadJsonArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function loadApplications(): HackerApplication[] {
  return loadJsonArray<HackerApplication>(APPLICATIONS_STORAGE_KEY, []);
}

function buildMemberFromApp(app: HackerApplication, role: string): TeamMember {
  const branchSection = [app.branch, app.section ? `Sec ${app.section}` : '']
    .filter(Boolean)
    .join(' - ');
  return {
    id: `mem-${app.id}`,
    name: app.name,
    email: app.email,
    mobileNumber: app.mobileNumber,
    rollNo: app.rollNo || 'N/A',
    branchSection: branchSection || 'N/A',
    role,
  };
}

function PublicApp() {
  const navigate = useNavigate();
  const { timerState } = useHackathonTimer();
  const { signIn: signInAdmin, refreshAdmin } = useAdminAuth();
  const [teams, setTeams] = useState<TeamDetails[]>(() =>
    loadJsonArray<TeamDetails>(TEAMS_STORAGE_KEY, []).filter(
      (t) => Boolean(t && t.teamCode && t.leadEmail),
    ),
  );
  const [winnersBundle, setWinnersBundle] = useState<WinnersPortalBundle | null>(null);

  useEffect(() => {
    let active = true;
    void fetchWinnersPortalState().then((res) => {
      if (active) setWinnersBundle(res);
    });
    return () => {
      active = false;
    };
  }, []);
  const [session, setSession] = useState<AuthSession | null>(() => {
    const saved = loadSavedSession();
    if (
      !isSupabaseConfigured &&
      saved &&
      saved.role === 'user' &&
      findMemberConflict(loadJsonArray<TeamDetails>(TEAMS_STORAGE_KEY, []), saved.email)
    ) {
      return null;
    }
    return saved;
  });
  const sessionRef = useRef<AuthSession | null>(session);
  sessionRef.current = session;
  const [page, setPage] = useState<AppPage>(() =>
    window.location.hash.startsWith(DASHBOARD_HASH) && loadSavedSession() ? 'dashboard' : 'home',
  );
  const [applications, setApplications] = useState<HackerApplication[]>(() => loadApplications());
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode | null>(null);

  useEffect(() => {
    try {
      if (session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures in restricted browsing contexts
    }
  }, [session]);

  useEffect(() => {
    try {
      window.localStorage.setItem(APPLICATIONS_STORAGE_KEY, JSON.stringify(applications));
    } catch {
      // Ignore storage failures
    }
  }, [applications]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TEAMS_STORAGE_KEY, JSON.stringify(teams));
    } catch {
      // Ignore storage failures
    }
  }, [teams]);

  useEffect(() => {
    if (
      !isSupabaseConfigured &&
      session?.role === 'user' &&
      findMemberConflict(teams, session.email)
    ) {
      sessionRef.current = null;
      setSession(null);
      setPage('home');
    }
  }, [session, teams]);

  useEffect(() => {
    const handleHistoryChange = () => {
      if (!sessionRef.current) {
        setPage('home');
        return;
      }
      if (!window.location.hash.startsWith(DASHBOARD_HASH)) {
        window.history.pushState(null, '', DASHBOARD_HASH);
      }
      setPage('dashboard');
    };
    window.addEventListener('hashchange', handleHistoryChange);
    window.addEventListener('popstate', handleHistoryChange);
    return () => {
      window.removeEventListener('hashchange', handleHistoryChange);
      window.removeEventListener('popstate', handleHistoryChange);
    };
  }, []);

  const navigateTo = (nextPage: AppPage) => {
    setPage(nextPage);
    if (nextPage === 'dashboard') {
      if (!window.location.hash.startsWith(DASHBOARD_HASH)) {
        window.location.hash = DASHBOARD_HASH;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (window.location.hash.startsWith(DASHBOARD_HASH)) {
        window.history.pushState(null, '', window.location.pathname + window.location.search);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLogout = () => {
    void participantAuthService.signOutTeamLeader();
    sessionRef.current = null;
    setSession(null);
    navigateTo('home');
  };

  const handleUpdateApplicationStatus = (id: string, status: ApplicationStatus) => {
    setApplications((prev) =>
      prev.map((app) => (app.id === id ? { ...app, status } : app)),
    );
  };

  const ensureLeaderApplication = (nextSession: AuthSession) => {
    setApplications((prev) => {
      const exists = prev.some(
        (app) => (app?.email ?? '').toLowerCase() === (nextSession.email ?? '').toLowerCase(),
      );
      if (exists) return prev;
      const newApp: HackerApplication = {
        id: `app-${Date.now()}`,
        name: nextSession.name,
        email: nextSession.email,
        status: 'approved',
        submittedAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      };
      return [newApp, ...prev];
    });
  };

  const handleSaveRegistration = (data: RegistrationPayload, redirectToUserDashboard = false) => {
    const newApp: HackerApplication = {
      id: `app-${Date.now()}`,
      ...data,
      status: 'pending',
      submittedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };

    setApplications((prev) => {
      const existingIndex = prev.findIndex(
        (app) => (app?.email ?? '').toLowerCase() === (data.email ?? '').toLowerCase(),
      );
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          ...newApp,
          id: updated[existingIndex].id,
          gender: updated[existingIndex].gender ?? newApp.gender,
          avatarId: updated[existingIndex].avatarId ?? newApp.avatarId,
        };
        return updated;
      }
      return [newApp, ...prev];
    });

    if (redirectToUserDashboard) {
      if (!isSupabaseConfigured && findMemberConflict(teams, data.email, data.rollNo)) {
        return;
      }
      const nextSession: AuthSession = {
        name: data.name,
        email: data.email,
        role: 'user',
      };
      sessionRef.current = nextSession;
      setSession(nextSession);
      navigateTo('dashboard');
    }
  };

  useEffect(() => {
    if (!session || session.role !== 'user' || session.isWinnerCloudSession || !isSupabaseConfigured) {
      return;
    }
    let active = true;
    void participantAuthService.verifyActiveParticipant(session.email).then((isValid) => {
      if (!active || isValid) return;
      sessionRef.current = null;
      setSession(null);
      setPage('home');
    });
    const pullRemoteTeam = () => {
      const activeEmail = session.email.toLowerCase();
      void userTeamService.fetchMyTeam().then((remoteTeam) => {
        if (!active) return;
        if (!remoteTeam) {
          // Prune stale local teams from other leaders or already-deleted teams on shared browsers
          setTeams((prev) =>
            prev.filter(
              (t) =>
                (t.leadEmail ?? '').toLowerCase() === activeEmail && !t.isFormed,
            ),
          );
          return;
        }
        setTeams((prev) => {
          const existing = prev.find(
            (t) =>
              t.teamCode === remoteTeam.teamCode ||
              (t.leadEmail ?? '').toLowerCase() === (remoteTeam.leadEmail ?? '').toLowerCase(),
          );
          if (
            existing &&
            existing.teamCode === remoteTeam.teamCode &&
            existing.teamName === remoteTeam.teamName &&
            existing.isFormed === remoteTeam.isFormed &&
            (existing.problemStatementId ?? undefined) ===
              (remoteTeam.problemStatementId ?? undefined) &&
            existing.members.length === remoteTeam.members.length &&
            JSON.stringify(existing.members) === JSON.stringify(remoteTeam.members)
          ) {
            return prev;
          }
          return [remoteTeam];
        });
      });
    };

    pullRemoteTeam();
    const teamPoll = window.setInterval(pullRemoteTeam, 12_000);
    const onFocusOrOnline = () => pullRemoteTeam();
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);

    return () => {
      active = false;
      window.clearInterval(teamPoll);
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
    };
  }, [session?.email, session?.role]);

  const currentUserApplication = session
    ? applications.find((app) => (app?.email ?? '').toLowerCase() === (session.email ?? '').toLowerCase())
    : undefined;

  const handleCreateTeam = (teamName: string) => {
    if (!currentUserApplication) return;
    const teamCode = `HS-${Math.floor(1000 + Math.random() * 9000)}`;
    const newTeam: TeamDetails = {
      teamName,
      teamCode,
      leadEmail: currentUserApplication.email,
      isFormed: false,
      members: [buildMemberFromApp(currentUserApplication, 'Team Lead')],
    };
    setTeams((prev) => [newTeam, ...prev]);
  };

  const handleAddTeamMember = (teamCode: string, member: ManualMemberPayload): string | null => {
    const targetTeam = teams.find((t) => t.teamCode === teamCode);
    if (!targetTeam) return 'Team not found.';
    const liveMaxTeamSize = settingsService.getSettings().max_team_size || MAX_TEAM_SIZE;
    if (targetTeam.members.length >= liveMaxTeamSize) {
      return `Team has already reached ${liveMaxTeamSize}/${liveMaxTeamSize} members.`;
    }

    // In Supabase mode, cross-team conflicts are validated live by ptp_check_duplicate_participant;
    // avoid checking stale localStorage teams left over by other users on shared browsers.
    const teamsToCheckLocally = isSupabaseConfigured ? [targetTeam] : teams;
    const conflictTeam = findTeamForParticipant(teamsToCheckLocally, member.email, member.rollNo);
    if (conflictTeam) {
      return conflictTeam.teamCode === teamCode
        ? `${member.name} (or this email/roll no) is already in your team.`
        : `${member.name} (or this email/roll no) is already part of ${conflictTeam.teamName}.`;
    }

    const cleanPhone = member.mobileNumber.replace(/\D/g, '');
    if (cleanPhone) {
      const phoneConflict = targetTeam.members.some(
        (m) => (m.mobileNumber ?? '').replace(/\D/g, '') === cleanPhone,
      );
      if (phoneConflict) {
        return 'Phone number is already in use in your team.';
      }
    }

    const branchSection = [member.branch, member.section ? `Sec ${member.section}` : '']
      .filter(Boolean)
      .join(' - ');

    const newMember: TeamMember = {
      id: `mem-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: member.name,
      email: member.email,
      mobileNumber: member.mobileNumber,
      gender: member.gender,
      rollNo: member.rollNo,
      branchSection: branchSection || 'N/A',
      role: 'Member',
    };

    setTeams((prev) =>
      prev.map((team) =>
        team.teamCode === teamCode ? { ...team, members: [...team.members, newMember] } : team,
      ),
    );
    return null;
  };

  const handleUpdateTeam = (
    nextTeam: TeamDetails,
    options?: { localOnly?: boolean },
  ) => {
    const prevTeam = teams.find((t) => t.teamCode === nextTeam.teamCode);
    setTeams((prev) => prev.map((t) => (t.teamCode === nextTeam.teamCode ? nextTeam : t)));

    if (options?.localOnly) {
      return;
    }

    // Only write to Supabase teams & team_members when the Team Leader clicks "Submit & Lock"
    if (nextTeam.isFormed && !prevTeam?.isFormed) {
      void userTeamService.submitAndLockTeam(nextTeam).then((res) => {
        if (!res.ok) {
          setTeams((prev) =>
            prev.map((t) =>
              t.teamCode === nextTeam.teamCode ? { ...t, isFormed: false } : t,
            ),
          );
        }
      });
      return;
    }

    const rosterOrMetaChanged =
      prevTeam &&
      (prevTeam.teamName !== nextTeam.teamName ||
        (prevTeam.teamPhoto ?? null) !== (nextTeam.teamPhoto ?? null) ||
        JSON.stringify(prevTeam.members) !== JSON.stringify(nextTeam.members));

    if (prevTeam?.isFormed && nextTeam.isFormed && rosterOrMetaChanged) {
      void userTeamService.updateMyLockedTeam(nextTeam).then((res) => {
        if (!res.ok) {
          setTeams((prev) =>
            prev.map((t) => (t.teamCode === nextTeam.teamCode ? prevTeam : t)),
          );
        }
      });
    } else if (prevTeam?.isFormed && prevTeam.isFormed !== nextTeam.isFormed) {
      void userTeamService.updateTeam(nextTeam.teamCode, {
        teamName: nextTeam.teamName,
        isFormed: nextTeam.isFormed,
        teamPhoto: nextTeam.teamPhoto ?? null,
      });
    }
  };

  const handleDisbandTeam = (teamCode: string) => {
    const target = teams.find((t) => t.teamCode === teamCode);
    setTeams((prev) => prev.filter((team) => team.teamCode !== teamCode));
    if (target?.isFormed) {
      void userTeamService.disbandTeam(teamCode);
    }
  };

  const isDashboardView = page === 'dashboard' && session !== null;

  const handleDirectAdminPanel = async () => {
    try {
      await signInAdmin('admin@pixelhacks.dev', 'admin1234');
      navigate('/admin/dashboard');
    } catch {
      navigate('/admin/login');
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {isDashboardView ? (
        session.role === 'admin' ? (
          <RoleDashboard
            session={session}
            applications={applications}
            onUpdateStatus={handleUpdateApplicationStatus}
            onLogout={handleLogout}
          />
        ) : (
          <UserDashboard
            session={session}
            existingApplication={currentUserApplication}
            allApplications={applications}
            teams={teams}
            onSubmitRegistration={(payload) => {
              handleSaveRegistration(payload, true);
            }}
            onCreateTeam={handleCreateTeam}
            onAddTeamMember={handleAddTeamMember}
            onUpdateTeam={handleUpdateTeam}
            onDisbandTeam={handleDisbandTeam}
            onLogout={handleLogout}
          />
        )
      ) : (
        <>
          {winnersBundle?.published && winnersBundle.podium.length > 0 && (
            <div className="border-b border-amber-500/30 bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-amber-500/15 px-4 py-3 text-center text-xs text-white">
              <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3">
                <span className="rounded-full bg-amber-400 px-2.5 py-0.5 font-bold text-black">
                  OFFICIAL WINNERS ANNOUNCED
                </span>
                <span className="text-[#e5e5e5]">
                  {winnersBundle.podium
                    .map((p) => `${p.badge}: ${p.teamName} (${p.score}/100)`)
                    .join('  ·  ')}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/winners')}
                  className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-black hover:bg-emerald-400 cursor-pointer"
                >
                  Open Winners &amp; Winner Login →
                </button>
              </div>
            </div>
          )}
          <main>
            <Hero
              session={session}
              onOpenLogin={() => setAuthModalMode('login')}
              onAdminLogin={handleDirectAdminPanel}
              onLogout={handleLogout}
              onOpenRegister={() =>
                setAuthModalMode(timerState.registration_closed ? 'login' : 'register')
              }
              onOpenDashboard={() => navigateTo('dashboard')}
              registrationClosed={Boolean(timerState.registration_closed)}
            />
            <section
              id="timeline-flow"
              className="relative w-full overflow-hidden border-t border-b border-white/10 bg-[#000000] pt-14 pb-10 text-white sm:pt-20 sm:pb-14"
              style={{
                backgroundColor: '#000000',
                backgroundImage:
                  'linear-gradient(to right, rgba(255, 255, 255, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
                backgroundSize: '72px 72px',
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(0,0,0,0.85)_100%)]"
              />
              <div className="relative z-10 mx-auto mb-8 max-w-4xl px-4 text-center sm:mb-12">
                <p className="font-mono text-xs tracking-[0.24em] text-[#4285F4] uppercase">
                  {EVENT_INFO.dates} · 10:00 AM – 4:00 PM
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-5xl">
                  Event Timeline Flow
                </h2>
              </div>
              <div className="relative z-10">
                <ScrollTimeline milestones={EVENT_MILESTONES} />
              </div>
            </section>
            <Tracks />
            {(timerState.committee_visible ?? true) && <Team01 />}
          </main>
          <Footer />
        </>
      )}

      <AuthModal
        mode={
          authModalMode === 'register' && timerState.registration_closed ? 'login' : authModalMode
        }
        teams={teams}
        registrationClosed={Boolean(timerState.registration_closed)}
        onChangeMode={(nextMode) =>
          setAuthModalMode(
            timerState.registration_closed && nextMode === 'register' ? 'login' : nextMode,
          )
        }
        onClose={() => setAuthModalMode(null)}
        onLogin={(nextSession, profile, winnerTeam) => {
          if (nextSession.role === 'admin') {
            if (isSupabaseConfigured) {
              void refreshAdmin().then((adminUser) => {
                navigate(adminUser ? '/admin/dashboard' : '/admin/login');
              });
            } else {
              void handleDirectAdminPanel();
            }
            return;
          }
          if (!isSupabaseConfigured && !winnerTeam && findMemberConflict(teams, nextSession.email)) {
            return;
          }
          if (winnerTeam) {
            setTeams((prev) => {
              const filtered = prev.filter((t) => t.teamCode !== winnerTeam.teamCode);
              return [...filtered, winnerTeam];
            });
          }
          if (profile) {
            handleSaveRegistration(profile, false);
          } else {
            ensureLeaderApplication(nextSession);
          }
          sessionRef.current = nextSession;
          setSession(nextSession);
          if (winnerTeam) {
            window.location.hash = '#/dashboard/winner';
            setPage('dashboard');
          } else {
            navigateTo('dashboard');
          }
        }}
        onSubmitApplication={(payload) => handleSaveRegistration(payload, true)}
      />
    </div>
  );
}

function DemoScreenPage() {
  const { timerState } = useHackathonTimer();
  const noop = () => {};
  return (
    <div className="min-h-screen bg-black text-white">
      <main>
        <Hero
          session={null}
          onOpenLogin={noop}
          onAdminLogin={noop}
          onLogout={noop}
          onOpenRegister={noop}
          onOpenDashboard={noop}
          displayOnly
        />
        <section
          id="timeline-flow"
          className="relative w-full overflow-hidden border-t border-b border-white/10 bg-[#000000] pt-14 pb-10 text-white sm:pt-20 sm:pb-14"
          style={{
            backgroundColor: '#000000',
            backgroundImage:
              'linear-gradient(to right, rgba(255, 255, 255, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
            backgroundSize: '72px 72px',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(0,0,0,0.85)_100%)]"
          />
          <div className="relative z-10 mx-auto mb-8 max-w-4xl px-4 text-center sm:mb-12">
            <p className="font-mono text-xs tracking-[0.24em] text-[#4285F4] uppercase">
              {EVENT_INFO.dates} · 10:00 AM – 4:00 PM
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Event Timeline Flow
            </h2>
          </div>
          <div className="relative z-10">
            <ScrollTimeline milestones={EVENT_MILESTONES} />
          </div>
        </section>
        <Tracks />
        {(timerState.committee_visible ?? true) && <Team01 />}
      </main>
      <Footer />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AdminThemeProvider>
      <ToastProvider>
        <AdminAuthProvider>
          <TimerProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<PublicApp />} />
                <Route path="/certificates" element={<CertificatesPortalPage />} />
                <Route path="/winners" element={<WinnersPortalPage />} />
                <Route path="/demo" element={<DemoScreenPage />} />
                <Route
                  path="/verify"
                  element={
                    <Suspense
                      fallback={
                        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
                          Loading verification...
                        </div>
                      }
                    >
                      <PublicVerifyPage />
                    </Suspense>
                  }
                />
                <Route path="/admin/login" element={<AdminLoginPage />} />

                <Route path="/admin" element={<ProtectedAdminRoute />}>
                  <Route element={<AdminLayout />}>
                    <Route index element={<Navigate to="/admin/dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardPage />} />
                    <Route path="teams" element={<TeamsPage />} />
                    <Route path="teams/:teamId" element={<TeamsPage />} />
                    <Route path="seating" element={<SeatingPage />} />
                    <Route path="attendance" element={<AttendanceScanPage />} />
                    <Route
                      path="certificates"
                      element={
                        <Suspense
                          fallback={
                            <div className="p-6 text-sm text-[#888]">
                              Loading Certificate Studio...
                            </div>
                          }
                        >
                          <AdminCertificateStudio />
                        </Suspense>
                      }
                    />
                    <Route path="problems" element={<ProblemsPage />} />
                    <Route path="timer" element={<TimerPage />} />
                    <Route path="submissions" element={<SubmissionsPage />} />
                    <Route path="winners" element={<WinnersPage />} />
                    <Route path="credentials" element={<CredentialsPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </TimerProvider>
        </AdminAuthProvider>
      </ToastProvider>
    </AdminThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
