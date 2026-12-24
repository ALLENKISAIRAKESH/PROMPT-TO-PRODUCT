import {
  Award,
  CalendarCheck,
  ChevronDown,
  ExternalLink,
  FileText,
  Home,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Trophy,
  UploadCloud,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useToast } from '@/components/ui/toast';
import { useAvatar } from '@/context/AvatarContext';
import { getAvatarsByGender } from '@/data/avatars';
import { seatingService } from '@/features/seating/seatingService';
import { supabaseSync } from '@/services/supabaseSync';
import {
  fetchWinnersPortalState,
  type WinnerPodiumEntry,
} from '@/services/winnersPortalService';
import { findMemberConflict } from '@/utils/teamAccess';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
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
import { UserWinnerSection } from './dashboard/UserWinnerSection';

interface UserDashboardProps {
  session: AuthSession;
  existingApplication?: HackerApplication;
  allApplications: HackerApplication[];
  teams: TeamDetails[];
  onSubmitRegistration: (payload: RegistrationPayload) => void;
  onCreateTeam: (teamName: string) => void;
  onAddTeamMember: (teamCode: string, member: ManualMemberPayload) => string | null;
  onUpdateTeam: (nextTeam: TeamDetails, options?: { localOnly?: boolean }) => void;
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
  'winner',
];

function getSectionFromHash(): UserDashboardSection {
  const hash = window.location.hash;
  if (!hash.startsWith('#/dashboard/')) return 'overview';
  const slug = hash.slice('#/dashboard/'.length) as UserDashboardSection;
  return VALID_SECTIONS.includes(slug) ? slug : 'overview';
}

const WHATSAPP_COMMUNITY_URL = 'https://chat.whatsapp.com/KJnAfvDRjFx3xLHEaDVw4b';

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
  const { toast } = useToast();
  const [activeSection, setActiveSection] = useState<UserDashboardSection>(() =>
    getSectionFromHash(),
  );
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const [showWhatsappModal, setShowWhatsappModal] = useState(false);

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPassword.length < 6) {
      setPwError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }
    setPwSaving(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.updateUser({
          password: newPassword,
          data: { admin_visible_password: newPassword },
        });
        if (error) {
          setPwError(error.message);
          return;
        }
      }
      toast({
        title: 'Password updated',
        description: 'Your login password has been changed successfully.',
        type: 'success',
      });
      setNewPassword('');
      setConfirmPassword('');
      setChangePwOpen(false);
    } finally {
      setPwSaving(false);
    }
  };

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
  const [allocatedRoom, setAllocatedRoom] = useState<{
    roomName: string;
    slotIndex: number;
    domain: string;
    teamCode: string;
    teamName: string;
  } | null>(null);
  const [winnerEntry, setWinnerEntry] = useState<WinnerPodiumEntry | null>(null);

  useEffect(() => {
    let active = true;
    const myEmail = (existingApplication?.email ?? session.email ?? '').trim().toLowerCase();
    const currentTeam = teams.find((t) => (t?.leadEmail ?? '').toLowerCase() === myEmail);
    void fetchWinnersPortalState().then((bundle) => {
      if (!active || !bundle) return;
      const match = bundle.podium.find(
        (p) =>
          (currentTeam?.teamCode &&
            p.teamCode.toUpperCase() === currentTeam.teamCode.toUpperCase()) ||
          (p.loginCredentials?.loginId &&
            p.loginCredentials.loginId.trim().toLowerCase() === myEmail),
      );
      setWinnerEntry(match ?? null);
    });
    return () => {
      active = false;
    };
  }, [existingApplication?.email, session.email, teams]);

  const visibleSidebarItems = winnerEntry
    ? [
        ...SIDEBAR_ITEMS,
        {
          id: 'winner' as UserDashboardSection,
          label: 'Winner',
          shortLabel: 'Winner',
          icon: Trophy,
        },
      ]
    : SIDEBAR_ITEMS;

  useEffect(() => {
    if (!existingApplication) return;
    let active = true;
    const myEmail = (existingApplication.email ?? '').toLowerCase();
    const currentTeam = teams.find((t) => (t?.leadEmail ?? '').toLowerCase() === myEmail);
    if (!currentTeam?.teamCode) {
      setAllocatedRoom(null);
      return;
    }
    void seatingService.getMyPublishedAllocation(currentTeam.teamCode).then((res) => {
      if (active) setAllocatedRoom(res);
    });
    return () => {
      active = false;
    };
  }, [existingApplication, teams, activeSection]);

  const teamsRef = useRef(teams);
  teamsRef.current = teams;
  const onUpdateTeamRef = useRef(onUpdateTeam);
  onUpdateTeamRef.current = onUpdateTeam;

  useEffect(() => {
    let active = true;
    const myEmail = (existingApplication?.email ?? '').toLowerCase();
    const syncProblems = () => {
      const latestTeam = teamsRef.current.find(
        (t) => (t?.leadEmail ?? '').toLowerCase() === myEmail,
      );
      void supabaseSync.fetchPublishedProblems(latestTeam?.teamCode).then((res) => {
        if (!active || !res) return;
        setRemoteProblems(res.problems);
        setRemoteTeamCounts(res.teamCounts);
        if (res.myTeamSynced && latestTeam) {
          const remotePs = res.myTeamPsId ?? undefined;
          const localPs = latestTeam.problemStatementId ?? undefined;
          if (remotePs !== localPs) {
            onUpdateTeamRef.current(
              { ...latestTeam, problemStatementId: remotePs },
              { localOnly: true },
            );
            setWorkspace((prev) =>
              prev ? { ...prev, problemStatementId: res.myTeamPsId ?? null } : prev,
            );
          }
        }
      });
    };
    syncProblems();
    const interval = window.setInterval(syncProblems, 6000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [activeSection, existingApplication?.email]);

  useEffect(() => {
    if (!existingApplication) return;
    let active = true;
    const myEmail = (existingApplication.email ?? '').toLowerCase();
    const currentTeam = teams.find((t) => (t?.leadEmail ?? '').toLowerCase() === myEmail);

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
    if (!isSupabaseConfigured) {
      const conflict = findMemberConflict(teams, trimmedEmail, rollNo.trim());
      if (conflict) {
        setFormError(
          `Access denied: ${conflict.memberName} is registered as a Team Member in ${conflict.team.teamName}. Only Team Leaders can access the dashboard.`,
        );
        return;
      }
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

  const memberConflict = isSupabaseConfigured
    ? null
    : findMemberConflict(teams, session.email, existingApplication?.rollNo);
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
    const myEmail = (existingApplication.email ?? '').toLowerCase();
    const myTeam =
      teams.find((t) => (t?.leadEmail ?? '').toLowerCase() === myEmail) ?? null;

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

    const handleTeamUpdateWithWhatsapp = (updatedTeam: TeamDetails) => {
      const wasFormed = Boolean(myTeam?.isFormed);
      onUpdateTeam(updatedTeam);
      if (!wasFormed && updatedTeam.isFormed) {
        setShowWhatsappModal(true);
      }
    };

    const handleSelectProblem = async (problemId: string) => {
      if (!myTeam || (myTeam.leadEmail ?? '').toLowerCase() !== myEmail || myTeam.problemStatementId) {
        return;
      }
      if (!myTeam.isFormed) {
        toast({
          title: 'Submit Your Team First',
          description: 'Please submit/lock your team in the Home tab before selecting a Problem Statement.',
          type: 'warning',
        });
        return;
      }
      if (isSupabaseConfigured) {
        const res = await supabaseSync.selectProblemForTeam(myTeam.teamCode, problemId);
        if (!res.ok) {
          toast({
            title: 'Problem Statement Unavailable',
            description: res.error || 'Could not lock this problem statement.',
            type: 'error',
          });
          const refreshed = await supabaseSync.fetchPublishedProblems(myTeam.teamCode);
          if (refreshed) {
            setRemoteProblems(refreshed.problems);
            setRemoteTeamCounts(refreshed.teamCounts);
          }
          return;
        }
      }
      onUpdateTeam({ ...myTeam, problemStatementId: problemId }, { localOnly: true });
      setWorkspace((prev) => (prev ? { ...prev, problemStatementId: problemId } : prev));
      toast({
        title: 'Problem Statement Locked',
        description: 'Your team’s Problem Statement selection has been saved.',
        type: 'success',
      });
      const refreshed = await supabaseSync.fetchPublishedProblems(myTeam.teamCode);
      if (refreshed) {
        setRemoteProblems(refreshed.problems);
        setRemoteTeamCounts(refreshed.teamCounts);
      }
    };

    const handleClearProblem = () => {
      if (!myTeam || (myTeam.leadEmail ?? '').toLowerCase() !== myEmail) {
        return;
      }
      onUpdateTeam({ ...myTeam, problemStatementId: undefined }, { localOnly: true });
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
            <img
              src="/ptp-logo.jpg"
              alt={EVENT_INFO.name}
              className="h-8 w-8 shrink-0 rounded-full border border-[#333] object-cover"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-bold text-white">{EVENT_INFO.name}</p>
                <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Lead
                </span>
              </div>
              <p className="truncate text-[10px] text-[#888]">{existingApplication.name}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => setChangePwOpen(true)}
              aria-label="Change Password"
              title="Change Password"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#333] bg-[#121212] text-[#aaa] transition hover:border-[#666] hover:text-white cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
            </button>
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
            className={`mb-5 flex items-center border-b border-[#1c1c1c] pb-4 ${
              isSidebarCollapsed ? 'flex-col gap-3' : 'justify-between px-2'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/ptp-logo.jpg"
                alt={EVENT_INFO.name}
                className="h-9 w-9 shrink-0 rounded-full border border-[#333] object-cover"
              />
              {!isSidebarCollapsed && (
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold tracking-tight text-white">
                    {EVENT_INFO.name}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#888]">
                    Team Lead Portal
                  </p>
                </div>
              )}
            </div>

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

          <nav className="flex gap-1.5 overflow-x-auto md:flex-col">
            {visibleSidebarItems.map((item) => {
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

            <a
              href={WHATSAPP_COMMUNITY_URL}
              target="_blank"
              rel="noopener noreferrer"
              title={isSidebarCollapsed ? 'WhatsApp Community' : undefined}
              className={`mt-2 flex shrink-0 items-center rounded-md border border-emerald-500/30 bg-emerald-500/10 py-2.5 text-left text-sm font-medium text-emerald-300 transition hover:border-emerald-500/50 hover:bg-emerald-500/20 hover:text-emerald-200 ${
                isSidebarCollapsed ? 'justify-center px-3 md:px-0' : 'gap-2.5 px-3.5'
              }`}
            >
              <MessageCircle className="h-4 w-4 shrink-0 text-emerald-400" />
              {!isSidebarCollapsed && (
                <>
                  <span className="flex-1">WhatsApp Community</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
                </>
              )}
            </a>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 px-3.5 py-4 pb-24 sm:px-6 sm:py-5 sm:pb-24 lg:px-8 md:h-screen md:overflow-y-auto md:pb-8">
          {/* Desktop Top-Right Profile Corner */}
          <div className="hidden items-center justify-end gap-2.5 md:flex md:-mb-9">
            <ThemeToggle compact />
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-2.5 rounded-xl border border-[#2a2a2a] bg-[#0d0d0d] px-3 py-1.5 text-left transition hover:border-[#444] cursor-pointer"
              >
                <ProfileAvatar
                  email={existingApplication.email}
                  name={existingApplication.name}
                  avatarId={existingApplication.avatarId}
                  gender={existingApplication.gender}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{existingApplication.name}</p>
                  <div className="mt-0.5 flex items-center gap-1">
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.2 text-[9px] font-semibold text-emerald-300">
                      Team Lead
                    </span>
                    <span
                      className={`rounded-full border px-1.5 py-0.2 text-[9px] font-semibold capitalize ${STATUS_BADGE[existingApplication.status]}`}
                    >
                      {existingApplication.status}
                    </span>
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#888]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-[#2a2a2a] bg-[#0d0d0d] p-2 shadow-2xl">
                  <div className="border-b border-[#222] px-3 py-2.5">
                    <p className="text-xs font-bold text-white">{existingApplication.name}</p>
                    <p className="truncate text-[11px] text-[#888]">{existingApplication.email}</p>
                    {existingApplication.rollNo && (
                      <p className="mt-0.5 font-mono text-[10px] text-[#666]">
                        {existingApplication.rollNo}
                      </p>
                    )}
                  </div>
                  <div className="mt-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setPwError('');
                        setChangePwOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#ddd] transition hover:bg-[#1a1a1a] hover:text-white cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Change Password
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogout();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/10 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Log Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {changePwOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
              <div className="w-full max-w-sm rounded-xl border border-[#2a2a2a] bg-[#0d0d0d] p-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#222] pb-3">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-emerald-400" />
                    <h4 className="text-sm font-bold text-white">Change Password</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChangePwOpen(false)}
                    aria-label="Close change password"
                    className="rounded-md p-1 text-[#888] hover:bg-[#1a1a1a] hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleChangePassword} className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#aaa]">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password (min 6 chars)"
                      className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#aaa]">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                    />
                  </div>
                  {pwError && <p className="text-xs font-medium text-rose-400">{pwError}</p>}
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setChangePwOpen(false)}
                      className="rounded-md border border-[#333] px-3 py-1.5 text-xs font-medium text-[#aaa] hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={pwSaving}
                      className="rounded-md bg-[#ededed] px-4 py-1.5 text-xs font-semibold text-black hover:bg-white disabled:opacity-50 cursor-pointer"
                    >
                      {pwSaving ? 'Updating...' : 'Update Password'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {activeSection === 'overview' && (
            <div className="space-y-4">
              <div className="border-b border-[#222] pb-3.5">
                <h3 className="text-xl font-bold text-white">Home &amp; Team Details</h3>
                <p className="text-xs text-[#888]">
                  Team Leader Portal · Registered for {EVENT_INFO.name} on{' '}
                  {existingApplication.submittedAt}
                </p>
              </div>

              {allocatedRoom && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-500/20 text-emerald-300">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        Allocated Seating Room
                      </p>
                      <p className="text-base font-bold text-white">
                        {allocatedRoom.roomName} · Slot #{allocatedRoom.slotIndex}
                      </p>
                      <p className="text-xs text-[#bbb]">
                        {allocatedRoom.teamName} ({allocatedRoom.teamCode}) · Domain:{' '}
                        <span className="text-white">{allocatedRoom.domain}</span>
                      </p>
                    </div>
                  </div>
                </div>
              )}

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
                  onUpdateTeam={handleTeamUpdateWithWhatsapp}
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
                      onUpdateTeam={handleTeamUpdateWithWhatsapp}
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

          {activeSection === 'winner' && winnerEntry && (
            <UserWinnerSection winnerEntry={winnerEntry} />
          )}
        </main>

        <PopoutTimerHost
          isOpen={isTimerPopoutOpen}
          popoutWindow={popoutTimerWindow}
          onClose={handleCloseTimerPopout}
        />

        {showWhatsappModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-emerald-500/30 bg-[#0c0c0c] p-6 text-center shadow-2xl">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
                <MessageCircle className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-white">Team Locked! Join WhatsApp Community</h3>
              <p className="mt-2 text-xs text-[#aaa]">
                Your team registration is locked. Join the official Prompt to Product WhatsApp
                group for live announcements, schedule updates, and support.
              </p>
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <a
                  href={WHATSAPP_COMMUNITY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowWhatsappModal(false)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-black transition hover:bg-emerald-400"
                >
                  <MessageCircle className="h-4 w-4" />
                  Join WhatsApp Group
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setShowWhatsappModal(false)}
                  className="inline-flex items-center justify-center rounded-lg border border-[#333] bg-[#141414] px-4 py-2.5 text-xs font-semibold text-[#ccc] transition hover:border-[#555] hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile dashboard navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#222] bg-[#0a0a0a]/95 px-1.5 py-1.5 backdrop-blur-md md:hidden"
      >
        <div className={`grid gap-1 ${visibleSidebarItems.length === 6 ? 'grid-cols-6' : 'grid-cols-5'}`}>
          {visibleSidebarItems.map((item) => {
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
                  gender={existingApplication.gender}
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
          </form>
        </div>
      </div>
    </section>
  );
}
