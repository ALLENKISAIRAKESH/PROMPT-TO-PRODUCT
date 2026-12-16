import {
  Award,
  ChevronRight,
  Clock,
  FileCode2,
  FolderGit2,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  Lightbulb,
  LogOut,
  Menu,
  Monitor,
  QrCode,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useToast } from '../components/ui/toast';
import { resolveAllowedAdminRoutes } from '../config/adminAccess';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { useHackathonTimer } from '../contexts/TimerContext';
import { cn, formatDurationHMS, getInitials } from '../lib/utils';
import { checkSupabaseHealth, isSupabaseConfigured, supabase } from '../lib/supabase';
import { supabaseSync } from '../services/supabaseSync';

const NAV_ITEMS = [
  { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Participants & Teams', path: '/admin/teams', icon: Users },
  { label: 'Seating Arrangement', path: '/admin/seating', icon: LayoutGrid },
  { label: 'Attendance Scan', path: '/admin/attendance', icon: QrCode },
  { label: 'Certificates', path: '/admin/certificates', icon: FileCode2 },
  { label: 'Problem Statements', path: '/admin/problems', icon: Lightbulb },
  { label: 'Hackathon Timer', path: '/admin/timer', icon: Clock },
  { label: 'Submissions', path: '/admin/submissions', icon: FolderGit2 },
  { label: 'Winners', path: '/admin/winners', icon: Award },
  { label: 'Credentials', path: '/admin/credentials', icon: KeyRound },
];

const ROUTE_TITLES: Record<string, string> = {
  '/admin/dashboard': 'Analytics Dashboard',
  '/admin/teams': 'Participants & Teams',
  '/admin/seating': 'Automatic Seating Arrangement',
  '/admin/attendance': 'Attendance Scan',
  '/admin/certificates': 'Certificates & Verification',
  '/admin/problems': 'Problem Statements',
  '/admin/timer': 'Hackathon Timer',
  '/admin/submissions': 'Submissions',
  '/admin/winners': 'Winners',
  '/admin/credentials': 'Admin Login Credentials',
};

export function AdminLayout() {
  const { admin, signOut } = useAdminAuth();
  const { timerState, remainingSeconds } = useHackathonTimer();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    void supabaseSync.hydrateAdminStore(true);
    const interval = window.setInterval(() => {
      void supabaseSync.hydrateAdminStore(true);
    }, 12_000);
    const onFocusOrOnline = () => {
      void checkSupabaseHealth();
      void supabaseSync.hydrateAdminStore(true);
    };
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);

    if (!isSupabaseConfigured || !supabase) {
      return () => {
        window.clearInterval(interval);
        window.removeEventListener('focus', onFocusOrOnline);
        window.removeEventListener('online', onFocusOrOnline);
      };
    }

    const client = supabase;
    const channel = client
      .channel('admin-db-live-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'participants' }, () => {
        void supabaseSync.hydrateAdminStore(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams' }, () => {
        void supabaseSync.hydrateAdminStore(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_members' }, () => {
        void supabaseSync.hydrateAdminStore(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'problem_statements' }, () => {
        void supabaseSync.hydrateAdminStore(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ptp_attendance_records' }, () => {
        void supabaseSync.hydrateAdminStore(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions' }, () => {
        void supabaseSync.hydrateAdminStore(true);
      })
      .subscribe();

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
      void client.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isTeamDetail = /^\/admin\/teams\/.+/.test(location.pathname);
  const pageTitle = isTeamDetail
    ? 'Team Details'
    : ROUTE_TITLES[location.pathname] ?? 'Prompt to Product Admin';

  const breadcrumbs = isTeamDetail
    ? [
        { label: 'Admin', to: '/admin/dashboard' },
        { label: 'Participants & Teams', to: '/admin/teams' },
        { label: 'Team Details' },
      ]
    : null;

  const handleLogout = async () => {
    setDropdownOpen(false);
    await signOut();
    toast({ title: 'Signed out', description: 'You have been logged out safely.', type: 'info' });
    navigate('/admin/login', { replace: true });
  };

  const timerStatusColor =
    timerState.status === 'running'
      ? remainingSeconds <= 900
        ? 'border-rose-500/30 bg-rose-500/15 text-rose-300'
        : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
      : timerState.status === 'paused'
        ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
        : 'border-[#333] bg-[#121212] text-[#ccc]';

  const allowedRoutes = resolveAllowedAdminRoutes(admin);
  const visibleNavItems =
    allowedRoutes === 'all'
      ? NAV_ITEMS
      : NAV_ITEMS.filter((item) => allowedRoutes.includes(item.path));
  const homeRoute =
    allowedRoutes === 'all' ? '/admin/dashboard' : (allowedRoutes[0] ?? '/admin/teams');
  const isCurrentRouteAllowed =
    allowedRoutes === 'all' ||
    allowedRoutes.some(
      (route) => location.pathname === route || location.pathname.startsWith(`${route}/`),
    );

  if (!isCurrentRouteAllowed) {
    return <Navigate to={homeRoute} replace />;
  }

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-[#222] px-5">
        <Link to={homeRoute} className="flex items-center gap-2.5">
          <img
            src="/ptp-logo.jpg"
            alt="Prompt to Product"
            className="h-9 w-9 rounded-full border border-[#333] object-cover"
          />
          <div>
            <span className="block font-display text-base font-bold tracking-tight text-white">
              Prompt to Product
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#888]">
              Admin Console
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-[#888] hover:bg-[#1a1a1a] hover:text-white lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#ededed] font-semibold text-black'
                    : 'text-[#aaa] hover:bg-[#1a1a1a] hover:text-white',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-[#222] p-4">
        <Link
          to="/certificates"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-md border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 transition hover:border-sky-400 hover:bg-sky-500/20 hover:text-white"
        >
          <span className="flex items-center gap-2">
            <Award className="h-3.5 w-3.5" />
            Generate Certificates (/certificates)
          </span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
        <Link
          to="/demo"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-md border border-[#333] bg-[#121212] px-3 py-2 text-xs font-medium text-emerald-300 transition hover:border-emerald-500/50 hover:text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <Monitor className="h-3.5 w-3.5" />
            Demo Screen
          </span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
        <Link
          to="/"
          className="flex items-center justify-between rounded-md border border-[#333] bg-black px-3 py-2 text-xs font-medium text-[#aaa] transition hover:border-[#666] hover:text-white"
        >
          <span className="flex items-center gap-2">
            <FileCode2 className="h-3.5 w-3.5" />
            Public Event Site
          </span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="admin-themed-shell min-h-screen bg-[#121212] text-white">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-[#222] bg-[#0a0a0a] lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/80 backdrop-blur-xs lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="h-full w-72 border-r border-[#222] bg-[#0a0a0a] shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main wrapper */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#222] bg-[#0a0a0a]/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar menu"
              className="rounded-md border border-[#333] bg-black p-2 text-[#ccc] hover:border-[#666] hover:text-white lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              {breadcrumbs && (
                <nav
                  aria-label="Breadcrumb"
                  className="mb-0.5 flex items-center gap-1 text-[11px] text-[#888]"
                >
                  {breadcrumbs.map((crumb, idx) => (
                    <span key={crumb.label} className="flex items-center gap-1">
                      {idx > 0 && <ChevronRight className="h-3 w-3" />}
                      {crumb.to ? (
                        <Link to={crumb.to} className="hover:text-white">
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="font-medium text-[#ccc]">
                          {crumb.label}
                        </span>
                      )}
                    </span>
                  ))}
                </nav>
              )}
              <h1 className="truncate font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              disabled={syncingNow}
              onClick={async () => {
                setSyncingNow(true);
                try {
                  await checkSupabaseHealth();
                  await supabaseSync.hydrateAdminStore(true);
                  toast({
                    title: 'Synced with Live Database',
                    description: 'All teams, PS slots, attendance, and submissions refreshed.',
                    type: 'success',
                  });
                } finally {
                  setSyncingNow(false);
                }
              }}
              title="Force refresh all live data from Supabase"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-semibold text-[#ddd] transition hover:border-emerald-500/50 hover:text-white disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', syncingNow && 'animate-spin')} />
              <span className="hidden sm:inline">{syncingNow ? 'Syncing...' : 'Sync'}</span>
            </button>

            {/* Live hackathon countdown chip */}
            <Link
              to="/admin/timer"
              title="Open Hackathon Timer Controls"
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold tabular-nums transition hover:opacity-90',
                timerStatusColor,
              )}
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  timerState.status === 'running'
                    ? 'animate-pulse bg-emerald-400'
                    : timerState.status === 'paused'
                      ? 'bg-amber-400'
                      : 'bg-[#666]',
                )}
              />
              <Clock className="hidden h-3.5 w-3.5 sm:block" />
              <span>{formatDurationHMS(remainingSeconds)}</span>
              <span className="hidden text-[10px] uppercase tracking-wider opacity-75 md:inline">
                {timerState.status}
              </span>
            </Link>

            {/* Light / Dark toggle matching User Dashboard */}
            <ThemeToggle compact />

            {/* Admin avatar + logout dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-[#333] bg-[#121212] p-1 pr-2.5 transition hover:border-[#666] cursor-pointer"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#333] bg-black text-xs font-bold text-white">
                  {getInitials(admin?.name ?? 'Admin')}
                </span>
                <span className="hidden max-w-[120px] truncate text-xs font-medium text-white sm:block">
                  {admin?.name ?? 'Admin'}
                </span>
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#333] bg-[#121212] p-2 shadow-2xl">
                  <div className="border-b border-[#222] px-3 py-2">
                    <p className="truncate text-sm font-semibold text-white">
                      {admin?.name}
                    </p>
                    <p className="truncate text-xs text-[#888]">
                      {admin?.email}
                    </p>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
