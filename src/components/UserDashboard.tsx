import {
  Award,
  CalendarCheck,
  FileText,
  Home,
  Lock,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  UploadCloud,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAvatar } from '@/context/AvatarContext';
import { getAvatarsByGender } from '@/data/avatars';
import { supabaseSync } from '@/services/supabaseSync';
import { findMemberConflict } from '@/utils/teamAccess';
import { isSupabaseConfigured } from '../lib/supabase';
import { EVENT_INFO, PROBLEM_STATEMENTS } from '../data/hackathonData';
import type {
  ApplicationStatus,
  AttendanceCheckpoint,
  AuthSession,
  HackerApplication,
  ProblemStatement,
  ProjectSubmission,
  RegistrationPayload,
  TeamDetails,
  UserDashboardSection,
  UserGender,
} from '../types/auth';
import { CountdownTimer, PopoutTimerHost } from './dashboard/CountdownTimer';
import { UserAttendanceSection } from './dashboard/UserAttendanceSection';
import { UserCertificateSection } from './dashboard/UserCertificateSection';
import { UserIdCard } from './dashboard/UserIdCard';
import { UserProblemStatementSection } from './dashboard/UserProblemStatementSection';
import { UserSubmissionSection } from './dashboard/UserSubmissionSection';
import { type ManualMemberPayload, UserTeamSection } from './dashboard/UserTeamSection';

interface UserDashboardProps {
  session: AuthSession;
  existingApplication?: HackerApplication;
  allApplications: HackerApplication[];
  teams: TeamDetails[];
  onSubmitRegistration: (payload: RegistrationPayload) => void;
  onCreateTeam: (teamName: string) => void;
  onAddTeamMember: (teamCode: string, member: ManualMemberPayload) => string | null;
  onAddDemoMembers: (teamCode: string) => number;
  onUpdateTeam: (nextTeam: TeamDetails) => void;
  onDisbandTeam: (teamCode: string) => void;
  onLogout: () => void;
}

interface UserWorkspaceState {
  attendance: AttendanceCheckpoint[];
  submission: ProjectSubmission | null;
  problemStatementId?: string | null;
}

const STATUS_BADGE: Record<ApplicationStatus, string> = {
  approved: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  pending: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  waitlisted: 'border-[#333] bg-black text-[#aaa]',
};

const SIDEBAR_ITEMS: {
  id: UserDashboardSection;
  label: string;
  shortLabel: string;
  icon: typeof Home;
}[] = [
  { id: 'overview', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'attendance', label: 'Attendance', shortLabel: 'Attend', icon: CalendarCheck },
  { id: 'problems', label: 'Problem Statements', shortLabel: 'Problems', icon: FileText },
  { id: 'submission', label: 'Submission', shortLabel: 'Submit', icon: UploadCloud },
  { id: 'certificate', label: 'Certificate', shortLabel: 'Cert', icon: Award },
];

function buildDefaultWorkspace(): UserWorkspaceState {
  return {
    attendance: [
      {
        id: 'att-morning',
        label: 'Check-in Morning',
        schedule: 'Morning Session · 9:00 AM',
        checkedIn: false,
      },
      {
        id: 'att-afternoon',
        label: 'Check-in Afternoon',
        schedule: 'Afternoon Session · 2:00 PM',
        checkedIn: false,
      },
    ],
    submission: null,
    problemStatementId: null,
  };
}

function getWorkspaceStorageKey(email: string): string {
  return `hacksphere_workspace_${email.toLowerCase()}`;
}

function loadWorkspace(email: string): UserWorkspaceState {
  const defaults = buildDefaultWorkspace();
  try {
    const raw = window.localStorage.getItem(getWorkspaceStorageKey(email));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UserWorkspaceState>;
    const hasTwoSectionFormat =
      Array.isArray(parsed.attendance) &&
      parsed.attendance.length === 2 &&
      parsed.attendance.some((a) => a.id === 'att-morning') &&
      parsed.attendance.some((a) => a.id === 'att-afternoon');
    return {
      attendance: hasTwoSectionFormat ? (parsed.attendance as AttendanceCheckpoint[]) : defaults.attendance,
      submission: parsed.submission ?? null,
      problemStatementId: parsed.problemStatementId ?? null,
    };
  } catch {
    return defaults;
  }
}

const VALID_SECTIONS: UserDashboardSection[] = [
  'overview',
  'attendance',
  'problems',
  'submission',
  'certificate',
];

function getSectionFromHash(): UserDashboardSection {
  const hash = window.location.hash;
  if (!hash.startsWith('#/dashboard/')) return 'overview';
  const slug = hash.slice('#/dashboard/'.length) as UserDashboardSection;
  return VALID_SECTIONS.includes(slug) ? slug : 'overview';
}

export function UserDashboard({
  session,
  existingApplication,
  allApplications,
  teams,
  onSubmitRegistration,
  onCreateTeam,
  onAddTeamMember,
  onUpdateTeam,
  onDisbandTeam,
  onLogout,
}: UserDashboardProps) {
  const { getUserAvatarId, setUserAvatar } = useAvatar();
  const [activeSection, setActiveSection] = useState<UserDashboardSection>(() =>
    getSectionFromHash(),
  );

  useEffect(() => {
    const handleHashChange = () => {
      setActiveSection(getSectionFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, []);

  const navigateSection = (nextSection: UserDashboardSection) => {
    setActiveSection(nextSection);
    const targetHash = nextSection === 'overview' ? '#/dashboard' : `#/dashboard/${nextSection}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  };
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isTimerPopoutOpen, setIsTimerPopoutOpen] = useState(false);
  const [popoutTimerWindow, setPopoutTimerWindow] = useState<Window | null>(null);
  const [name, setName] = useState(existingApplication?.name ?? session.name);
  const [gender, setGender] = useState<UserGender>(existingApplication?.gender ?? 'male');
  const [branch, setBranch] = useState(existingApplication?.branch ?? '');
  const [section, setSection] = useState(existingApplication?.section ?? '');
  const [rollNo, setRollNo] = useState(existingApplication?.rollNo ?? '');
  const [mobileNumber, setMobileNumber] = useState(existingApplication?.mobileNumber ?? '');
  const [email, setEmail] = useState(existingApplication?.email ?? session.email);
  const [formError, setFormError] = useState('');
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(() =>
    existingApplication?.avatarId ??
    getUserAvatarId(session.email, session.name, existingApplication?.gender ?? 'male'),
  );
  const [workspace, setWorkspace] = useState<UserWorkspaceState | null>(() =>
    existingApplication ? loadWorkspace(existingApplication.email) : null,
  );
  const [remoteProblems, setRemoteProblems] = useState<ProblemStatement[] | undefined>(undefined);
  const [remoteTeamCounts, setRemoteTeamCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    const syncProblems = () => {
      void supabaseSync.fetchPublishedProblems().then((res) => {
        if (!active || !res) return;
        setRemoteProblems(res.problems);
        setRemoteTeamCounts(res.teamCounts);
      });
    };
    syncProblems();
    const interval = window.setInterval(syncProblems, 8000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [activeSection]);

  useEffect(() => {
    if (!existingApplication) return;
    let active = true;
    const myEmail = existingApplication.email.toLowerCase();
    const currentTeam = teams.find((t) => t.leadEmail.toLowerCase() === myEmail);

    void supabaseSync.isLeaderCheckedIn().then((att) => {
      if (!active || !att.checkedIn) return;
      setWorkspace((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          attendance: prev.attendance.map((c, idx) =>
            idx === 0 ? { ...c, checkedIn: true, checkedInAt: att.markedAt ?? c.checkedInAt } : c,
          ),
        };
      });
    });

    if (currentTeam?.isFormed) {
      void supabaseSync.fetchMySubmission(currentTeam.teamCode).then((sub) => {
        if (!active || !sub) return;
        setWorkspace((prev) => (prev ? { ...prev, submission: sub } : prev));
      });
    }

    return () => {
      active = false;
    };
  }, [existingApplication?.email, teams.length]);

  useEffect(() => {
    const nextGender = existingApplication?.gender ?? 'male';
    setName(existingApplication?.name ?? session.name);
    setGender(nextGender);
    setBranch(existingApplication?.branch ?? '');
    setSection(existingApplication?.section ?? '');
    setRollNo(existingApplication?.rollNo ?? '');
    setMobileNumber(existingApplication?.mobileNumber ?? '');
    setEmail(existingApplication?.email ?? session.email);
    setSelectedAvatarId(
      existingApplication?.avatarId ??
        getUserAvatarId(existingApplication?.email ?? session.email, session.name, nextGender),
    );
    setWorkspace(existingApplication ? loadWorkspace(existingApplication.email) : null);
  }, [existingApplication, session.email, session.name]);

  useEffect(() => {
    if (!existingApplication || !workspace) return;
    try {
      window.localStorage.setItem(
        getWorkspaceStorageKey(existingApplication.email),
        JSON.stringify(workspace),
      );
    } catch {
      // Ignore storage errors
    }
  }, [existingApplication, workspace]);

  useEffect(() => {
    return () => {
      if (popoutTimerWindow && !popoutTimerWindow.closed) {
        popoutTimerWindow.close();
      }
    };
  }, [popoutTimerWindow]);

  const handleCloseTimerPopout = () => {
    if (popoutTimerWindow && !popoutTimerWindow.closed) {
      popoutTimerWindow.close();
    }
    setPopoutTimerWindow(null);
    setIsTimerPopoutOpen(false);
  };

  const handleToggleTimerPopOut = async () => {
    if (isTimerPopoutOpen) {
      handleCloseTimerPopout();
      return;
    }

    const pip = (
      window as Window & {
        documentPictureInPicture?: {
          requestWindow: (opts?: { width?: number; height?: number }) => Promise<Window>;
        };
      }
    ).documentPictureInPicture;

    if (pip) {
      try {
        const pipWin = await pip.requestWindow({ width: 340, height: 190 });
        setPopoutTimerWindow(pipWin);
        setIsTimerPopoutOpen(true);
        return;
      } catch {
        // Fall back to window.open or in-app floating window
      }
    }

    const popup = window.open(
      '',
      'hacksphere-timer',
      'width=360,height=210,resizable=yes,scrollbars=no,status=no',
    );
    if (popup) {
      setPopoutTimerWindow(popup);
      setIsTimerPopoutOpen(true);
      return;
    }

    setPopoutTimerWindow(null);
    setIsTimerPopoutOpen(true);
  };

  const handleGenderChange = (nextGender: UserGender) => {
    setGender(nextGender);
    const matchingPool = getAvatarsByGender(nextGender);
    if (!matchingPool.some((p) => p.id === selectedAvatarId)) {
      setSelectedAvatarId(matchingPool[0].id);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      !name.trim() ||
      !branch.trim() ||
      !section.trim() ||
      !rollNo.trim() ||
      !mobileNumber.trim() ||
      !email.trim()
    ) {
      return;
    }

    if (existingApplication) {
      return;
    }

    const trimmedEmail = email.trim();
    const conflict = findMemberConflict(teams, trimmedEmail, rollNo.trim());
    if (conflict) {
      setFormError(
        `Access denied: ${conflict.memberName} is registered as a Team Member in ${conflict.team.teamName}. Only Team Leaders can access the dashboard.`,
      );
      return;
    }
    setFormError('');

    setUserAvatar(trimmedEmail, selectedAvatarId);

    onSubmitRegistration({
      name: name.trim(),
      gender,
      branch: branch.trim(),
      section: section.trim(),
      rollNo: rollNo.trim(),
      mobileNumber: mobileNumber.trim(),
      email: trimmedEmail,
      avatarId: selectedAvatarId,
    });
    navigateSection('overview');
  };

  const memberConflict = findMemberConflict(teams, session.email, existingApplication?.rollNo);
  if (memberConflict) {
    return (
      <section
        id="portal"
        className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black p-4 text-white"
        aria-label="Team leader access required"
      >
        <DotMatrixBackground />
        <div className="relative z-[2] w-full max-w-md rounded-xl border border-[#222] bg-[#121212] p-6 text-center shadow-2xl">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-rose-500/40 bg-rose-500/15 text-rose-300">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold text-white">Team Leader Access Only</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#aaa]">
            You are listed as a Team Member in{' '}
            <strong className="text-white">{memberConflict.team.teamName}</strong>. Only Team
            Leaders can access the dashboard and manage the website.
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#ededed] px-5 py-2 text-xs font-semibold text-black transition hover:bg-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Return to Landing Page
          </button>
        </div>
      </section>
    );
  }

  if (existingApplication && workspace) {
    const myEmail = existingApplication.email.toLowerCase();
    const myTeam =
      teams.find((t) => t.leadEmail.toLowerCase() === myEmail) ?? null;

    const loadingProblems = isSupabaseConfigured && remoteProblems === undefined;
    const problemCatalog =
      remoteProblems !== undefined
        ? remoteProblems
        : isSupabaseConfigured
          ? []
          : PROBLEM_STATEMENTS;
    const selectedProblemId = myTeam?.problemStatementId ?? null;
    const selectedProblem =
      problemCatalog.find((ps) => ps.id === selectedProblemId) ?? null;
    const showFormedTeamView = Boolean(myTeam && myTeam.isFormed);

    const handleSelectProblem = (problemId: string) => {
      if (!myTeam || myTeam.leadEmail.toLowerCase() !== myEmail || myTeam.problemStatementId) {
        return;
      }
      onUpdateTeam({ ...myTeam, problemStatementId: problemId });
      setWorkspace((prev) => (prev ? { ...prev, problemStatementId: problemId } : prev));
      if (myTeam.isFormed) {
        void supabaseSync.selectProblemForTeam(myTeam.teamCode, problemId);
      }
    };

    const handleClearProblem = () => {
      if (!myTeam || myTeam.leadEmail.toLowerCase() !== myEmail) {
        return;
      }
      onUpdateTeam({ ...myTeam, problemStatementId: undefined });
      setWorkspace((prev) => (prev ? { ...prev, problemStatementId: null } : prev));
      if (myTeam.isFormed) {
        void supabaseSync.clearProblemForTeam(myTeam.teamCode);
      }
    };

    return (
      <div
        id="portal"
        className="flex min-h-screen w-full flex-col bg-[#121212] text-white md:h-screen md:flex-row md:overflow-hidden"
        aria-label="User dashboard"
      >
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#222] bg-[#0a0a0a]/95 px-3.5 py-2.5 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <ProfileAvatar
              email={existingApplication.email}
              name={existingApplication.name}
              size="sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-bold text-white">{existingApplication.name}</p>
                <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Lead
                </span>
              </div>
              <p className="truncate text-[10px] text-[#888]">{EVENT_INFO.name}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log Out"
              title="Log Out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#333] bg-[#121212] text-[#aaa] transition hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Desktop Left Sidebar */}
        <aside
          aria-label="User dashboard navigation"
          className={`hidden border-r border-[#222] bg-[#0a0a0a] transition-all duration-200 md:block md:h-screen md:shrink-0 md:overflow-y-auto ${
            isSidebarCollapsed ? 'md:w-20 md:px-3 md:py-5' : 'md:w-72 md:p-6'
          }`}
        >
          <div
            className={`mb-5 flex items-center ${
              isSidebarCollapsed ? 'justify-between md:flex-col md:gap-3' : 'justify-between px-2'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <ProfileAvatar
                email={existingApplication.email}
                name={existingApplication.name}
                size="sm"
              />
              {!isSidebarCollapsed && (
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#888]">
                    Team Lead Portal
                  </p>
                  <p className="truncate text-sm font-bold text-white">
                    {existingApplication.name}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <ThemeToggle compact />
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#333] bg-[#121212] text-[#aaa] transition hover:border-[#666] hover:text-white md:inline-flex cursor-pointer"
              >
                {isSidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {!isSidebarCollapsed && (
            <div className="mb-5 flex flex-wrap items-center gap-1.5 px-2">
              <span className="inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                Team Lead
              </span>
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[existingApplication.status]}`}
              >
                {existingApplication.status}
              </span>
            </div>
          )}

          <nav className="flex gap-1.5 overflow-x-auto md:flex-col">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateSection(item.id)}
                  title={isSidebarCollapsed ? item.label : undefined}
                  className={`relative flex shrink-0 items-center rounded-md py-2.5 text-left text-sm font-medium transition cursor-pointer ${
                    isSidebarCollapsed
                      ? 'justify-center px-3 md:px-0'
                      : 'gap-2.5 px-3.5'
                  } ${
                    active
                      ? 'bg-[#ededed] font-semibold text-black'
                      : 'text-[#aaa] hover:bg-[#1a1a1a] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isSidebarCollapsed && <span className="flex-1">{item.label}</span>}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onLogout}
              title={isSidebarCollapsed ? 'Log Out' : undefined}
              className={`flex shrink-0 items-center rounded-md py-2.5 text-left text-sm font-medium text-[#888] transition hover:bg-[#1a1a1a] hover:text-white md:mt-4 md:border-t md:border-[#222] md:pt-4 cursor-pointer ${
                isSidebarCollapsed ? 'justify-center px-3 md:px-0' : 'gap-2.5 px-3.5'
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!isSidebarCollapsed && <span>Log Out</span>}
            </button>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-3.5 pb-24 sm:p-6 sm:pb-24 lg:p-8 md:h-screen md:overflow-y-auto md:pb-8">
          {activeSection === 'overview' && (
            <div className="space-y-4">
              <div className="border-b border-[#222] pb-3.5">
                <h3 className="text-xl font-bold text-white">Home &amp; Team Details</h3>
                <p className="text-xs text-[#888]">
                  Team Leader Portal · Registered for {EVENT_INFO.name} on{' '}
                  {existingApplication.submittedAt}
                </p>
              </div>

              <CountdownTimer
                isPoppedOut={isTimerPopoutOpen}
                onTogglePopOut={handleToggleTimerPopOut}
              />

              {!showFormedTeamView ? (
                /* Step 1 (Create Team) & Step 2 (Team Registration Form) before displaying Team Members & Team ID Card */
                <UserTeamSection
                  currentUser={existingApplication}
                  myTeam={myTeam}
                  allApplications={allApplications}
                  availableTeams={teams}
                  onCreateTeam={onCreateTeam}
                  onAddTeamMember={onAddTeamMember}
                  onUpdateTeam={onUpdateTeam}
                  onDisbandTeam={onDisbandTeam}
                />
              ) : (
                /* Step 3: Team formed -> Display Team Members alongside the Team ID Card */
                <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
                  <div className="min-w-0 lg:col-span-8">
                    <UserTeamSection
                      currentUser={existingApplication}
                      myTeam={myTeam}
                      allApplications={allApplications}
                      availableTeams={teams}
                      onCreateTeam={onCreateTeam}
                      onAddTeamMember={onAddTeamMember}
                      onUpdateTeam={onUpdateTeam}
                      onDisbandTeam={onDisbandTeam}
                    />
                  </div>

                  <div className="mx-auto w-full max-w-[360px] lg:col-span-4 lg:max-w-none">
                    <UserIdCard application={existingApplication} team={myTeam} />
                  </div>
                </div>
              )}
            </div>
          )}

          {activeSection === 'problems' && (
            <UserProblemStatementSection
              currentUserEmail={existingApplication.email}
              selectedProblemId={myTeam?.problemStatementId ?? null}
              myTeam={myTeam}
              allTeams={teams}
              problems={problemCatalog}
              loading={loadingProblems}
              remoteTeamCounts={remoteTeamCounts}
              onSelectProblem={handleSelectProblem}
              onClearProblem={handleClearProblem}
            />
          )}

          {activeSection === 'attendance' && (
            <UserAttendanceSection
              application={existingApplication}
              team={myTeam}
              checkpoints={workspace.attendance}
              onDemoCheckIn={() =>
                setWorkspace((prev) => {
                  if (!prev) return prev;
                  const nextIndex = prev.attendance.findIndex((c) => !c.checkedIn);
                  if (nextIndex === -1) return prev;
                  const nowTime = new Date().toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  });
                  return {
                    ...prev,
                    attendance: prev.attendance.map((c, idx) =>
                      idx === nextIndex ? { ...c, checkedIn: true, checkedInAt: nowTime } : c,
                    ),
                  };
                })
              }
              onResetDemoCheckIn={() =>
                setWorkspace((prev) =>
                  prev
                    ? {
                        ...prev,
                        attendance: prev.attendance.map((c) => ({
                          ...c,
                          checkedIn: false,
                          checkedInAt: undefined,
                        })),
                      }
                    : prev,
                )
              }
            />
          )}

          {activeSection === 'submission' && (
            <UserSubmissionSection
              submission={workspace.submission}
              selectedProblem={selectedProblem}
              myTeam={myTeam}
              onSaveSubmission={(nextSubmission) => {
                setWorkspace((prev) => (prev ? { ...prev, submission: nextSubmission } : prev));
                if (myTeam?.isFormed) {
                  void supabaseSync.saveSubmission(myTeam.teamCode, nextSubmission);
                }
              }}
              onGoToProblems={() => navigateSection('problems')}
            />
          )}

          {activeSection === 'certificate' && (
            <UserCertificateSection
              application={existingApplication}
              team={myTeam}
              selectedProblem={selectedProblem}
              submission={workspace.submission}
              checkpoints={workspace.attendance}
              onNavigateSection={(section) => navigateSection(section)}
            />
          )}
        </main>

        <PopoutTimerHost
          isOpen={isTimerPopoutOpen}
          popoutWindow={popoutTimerWindow}
          onClose={handleCloseTimerPopout}
        />
      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile dashboard navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#222] bg-[#0a0a0a]/95 px-1.5 py-1.5 backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateSection(item.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#ededed] font-semibold text-black shadow-sm'
                    : 'text-[#888] hover:bg-[#1a1a1a] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate leading-none">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
      </div>
    );
  }

  return (
    <section
      id="portal"
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black p-3 text-white sm:p-4"
      aria-label="User registration form"
    >
      <DotMatrixBackground />

      <div className="relative z-[2] mx-auto w-full max-w-[460px]">
        <div className="relative flex max-h-[calc(100vh-1.5rem)] flex-col items-center overflow-y-auto rounded-xl border border-[#222] bg-[#121212] p-5 shadow-[0_10px_40px_rgba(0,0,0,0.8)] sm:p-6">
          <ThemeToggle compact className="absolute left-3.5 top-3.5" />
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            title="Log Out"
            className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-md border border-[#333] px-2.5 py-1 text-[11px] font-medium text-[#aaa] transition hover:border-[#666] hover:text-white cursor-pointer"
          >
            <LogOut className="h-3 w-3" />
            Log Out
          </button>
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-full border border-[#333] bg-[#111] text-xs font-bold text-white">
            HS
          </div>
          <h2 className="text-center text-lg font-semibold tracking-tight text-white">
            {EVENT_INFO.name} Team Lead Registration
          </h2>
          <p className="mt-0.5 text-center text-xs text-[#888]">
            Complete your Team Leader registration to open the dashboard.
          </p>

          <div className="my-3 h-px w-full bg-[#222]" />

          <form onSubmit={handleSubmit} className="flex w-full flex-col gap-2.5">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="mb-1 block text-xs font-medium text-[#aaa]">
                  Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reg-roll" className="mb-1 block text-xs font-medium text-[#aaa]">
                  Roll No
                </label>
                <input
                  id="reg-roll"
                  type="text"
                  required
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  placeholder="e.g. 22CS101"
                  className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-branch" className="mb-1 block text-xs font-medium text-[#aaa]">
                  Branch
                </label>
                <input
                  id="reg-branch"
                  type="text"
                  required
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="e.g. CSE"
                  className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reg-section" className="mb-1 block text-xs font-medium text-[#aaa]">
                  Sec
                </label>
                <input
                  id="reg-section"
                  type="text"
                  required
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g. A"
                  className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-mobile" className="mb-1 block text-xs font-medium text-[#aaa]">
                  Mobile Number
                </label>
                <input
                  id="reg-mobile"
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-[#aaa]">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                />
              </div>
            </div>

            {existingApplication ? (
              <div className="flex items-center gap-3 rounded-lg border border-[#222] bg-black px-3 py-2">
                <ProfileAvatar
                  email={existingApplication.email}
                  name={existingApplication.name}
                  avatarId={existingApplication.avatarId}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">Profile Illustration Locked</p>
                  <p className="text-[11px] text-[#888]">
                    Your profile pic was chosen at registration and cannot be changed.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <span className="mb-1 block text-xs font-medium text-[#aaa]">Gender</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['male', 'female'] as const).map((g) => {
                      const checked = gender === g;
                      return (
                        <label
                          key={g}
                          className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer sm:text-sm ${
                            checked
                              ? 'border-emerald-400 bg-emerald-500/15 text-white'
                              : 'border-[#333] bg-black text-[#aaa] hover:border-[#666]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="reg-gender"
                            value={g}
                            checked={checked}
                            onChange={() => handleGenderChange(g)}
                            className="accent-emerald-500"
                          />
                          <span>{g}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {formError && <p className="text-xs font-medium text-rose-400">{formError}</p>}

            <button
              type="submit"
              className="mt-1 w-full rounded-md bg-[#ededed] py-2.5 text-sm font-medium text-black transition hover:bg-white cursor-pointer"
            >
              Submit &amp; Open Dashboard
            </button>

            {!existingApplication && (
              <button
                type="button"
                onClick={() => {
                  const tag = Math.floor(100 + Math.random() * 900);
                  setName('Alex Rivera');
                  setRollNo(`22CS${tag}`);
                  setBranch('CSE');
                  setSection('A');
                  setMobileNumber(`9876543${tag}`);
                  setEmail(`leader${tag}@college.edu`);
                  handleGenderChange('male');
                  setFormError('');
                }}
                className="w-full rounded-md border border-[#333] bg-black py-2 text-xs font-semibold text-[#ccc] transition hover:border-[#666] hover:text-white cursor-pointer"
              >
                Fill Demo Details
              </button>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
