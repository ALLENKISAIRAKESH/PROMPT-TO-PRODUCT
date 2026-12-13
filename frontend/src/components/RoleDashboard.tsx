import { CheckCircle2, Clock, LogOut, ShieldCheck, Users } from 'lucide-react';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { TRACKS } from '../data/hackathonData';
import type { ApplicationStatus, AuthSession, HackerApplication } from '../types/auth';

interface RoleDashboardProps {
  session: AuthSession;
  applications: HackerApplication[];
  onUpdateStatus: (id: string, status: ApplicationStatus) => void;
  onLogout: () => void;
}

const STATUS_BADGE: Record<ApplicationStatus, string> = {
  approved: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  pending: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  waitlisted: 'border-[#333] bg-black text-[#aaa]',
};

function getTrackTitle(trackId: string): string {
  return TRACKS.find((track) => track.id === trackId)?.title ?? trackId;
}

export function RoleDashboard({
  session,
  applications,
  onUpdateStatus,
  onLogout,
}: RoleDashboardProps) {
  if (session.role !== 'admin') {
    return null;
  }

  const approvedCount = applications.filter((app) => app.status === 'approved').length;
  const pendingCount = applications.filter((app) => app.status === 'pending').length;

  return (
    <section
      id="portal"
      className="min-h-screen w-full bg-black p-4 text-white sm:p-8"
      aria-label="Admin portal"
    >
      <div className="w-full">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#222] bg-[#121212] p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#333] bg-black text-[#ededed]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-bold text-white">Welcome, {session.name}</h2>
                <span className="rounded-md border border-[#333] bg-black px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#ededed]">
                  Admin Role
                </span>
              </div>
              <p className="mt-1 text-sm text-[#888]">
                Signed in as <span className="text-white">{session.email}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <ThemeToggle />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#333] bg-black px-4 py-2 text-xs font-semibold text-[#ccc] transition hover:border-[#666] hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log Out
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#222] bg-[#121212] p-4">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#888]">
                <Users className="h-4 w-4 text-[#ededed]" />
                Total Applications
              </div>
              <p className="mt-2 text-2xl font-bold text-white">{applications.length}</p>
            </div>
            <div className="rounded-xl border border-[#222] bg-[#121212] p-4">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#888]">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Approved
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-300">{approvedCount}</p>
            </div>
            <div className="rounded-xl border border-[#222] bg-[#121212] p-4">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#888]">
                <Clock className="h-4 w-4 text-amber-400" />
                Pending Review
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-300">{pendingCount}</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#222] bg-[#121212]">
            <div className="border-b border-[#222] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">
                Hacker Applications (Admin Management)
              </h3>
            </div>
            <div className="divide-y divide-[#222]">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 md:flex-row md:items-center"
                >
                  <div className="flex items-start gap-3">
                    <ProfileAvatar email={app.email} name={app.name} size="sm" className="mt-0.5" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-medium text-white">{app.name}</span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE[app.status]}`}
                        >
                          {app.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#888]">
                      {app.email}
                      {app.branch ? ` · Branch: ${app.branch}` : ''}
                      {app.section ? ` · Sec: ${app.section}` : ''}
                      {app.rollNo ? ` · Roll No: ${app.rollNo}` : ''}
                      {app.mobileNumber ? ` · Mobile: ${app.mobileNumber}` : ''}
                      {app.trackId ? ` · ${getTrackTitle(app.trackId)}` : ''} · Submitted{' '}
                      {app.submittedAt}
                    </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(['approved', 'pending', 'waitlisted'] as const).map((nextStatus) => (
                      <button
                        key={nextStatus}
                        type="button"
                        disabled={app.status === nextStatus}
                        onClick={() => onUpdateStatus(app.id, nextStatus)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium capitalize transition ${
                          app.status === nextStatus
                            ? 'border-[#ededed] bg-[#ededed] text-black cursor-default'
                            : 'border-[#333] bg-black text-[#ccc] hover:border-[#666] hover:text-white cursor-pointer'
                        }`}
                      >
                        {nextStatus}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
