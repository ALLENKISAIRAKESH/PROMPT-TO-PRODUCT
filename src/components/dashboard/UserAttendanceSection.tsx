import { motion } from 'framer-motion';
import { CheckCircle2, Clock } from 'lucide-react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { ParticipantAttendancePass } from '@/features/qr-attendance/ParticipantAttendancePass';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { AttendanceCheckpoint, HackerApplication, TeamDetails } from '../../types/auth';
import { UserIdCard } from './UserIdCard';

interface UserAttendanceSectionProps {
  application: HackerApplication;
  team: TeamDetails | null;
  checkpoints: AttendanceCheckpoint[];
  onDemoCheckIn?: () => void;
  onResetDemoCheckIn?: () => void;
}

export function UserAttendanceSection({
  application,
  team,
  checkpoints,
  onDemoCheckIn,
  onResetDemoCheckIn,
}: UserAttendanceSectionProps) {
  const morning = checkpoints.find((c) => c.id === 'att-morning') ?? checkpoints[0];
  const afternoon = checkpoints.find((c) => c.id === 'att-afternoon') ?? checkpoints[1];

  const completedCount = checkpoints.filter((item) => item.checkedIn).length;
  const totalCount = checkpoints.length || 2;
  const percentage = Math.round((completedCount / totalCount) * 100);

  const points = [morning, afternoon].filter(Boolean);

  if (isSupabaseConfigured) {
    return (
      <div className="space-y-4">
        <div className="border-b border-[#222] pb-3.5">
          <h3 className="text-lg font-bold text-white">Attendance</h3>
          <p className="text-xs text-[#888]">
            Present your live rotating QR pass at the check-in desk for each session.
          </p>
        </div>
        <ParticipantAttendancePass application={application} team={team} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 border-b border-[#222] pb-3.5 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-lg font-bold text-white">Attendance</h3>
          <p className="text-xs text-[#888]">
            Present your ID card at the check-in desk for Morning and Afternoon verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {completedCount < totalCount && onDemoCheckIn && (
            <button
              type="button"
              onClick={onDemoCheckIn}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#ededed] px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-white cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Demo Check-In
            </button>
          )}
          {completedCount > 0 && onResetDemoCheckIn && (
            <button
              type="button"
              onClick={onResetDemoCheckIn}
              className="inline-flex items-center rounded-md border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-medium text-[#aaa] transition hover:border-[#666] hover:text-white cursor-pointer"
            >
              Reset
            </button>
          )}
          <span className="inline-flex rounded-md border border-[#333] bg-black px-3.5 py-1.5 text-xs font-semibold text-white">
            {completedCount} / {totalCount} Sessions Verified
          </span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* Left: 2-Point Progress Bar (Morning Check-in & Afternoon Check-in) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="relative flex flex-col justify-center overflow-hidden rounded-xl border border-[#222] bg-black p-3.5 sm:p-6 lg:col-span-7"
        >
          <DotMatrixBackground />

          <div className="relative z-10 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between rounded-lg border border-[#222] bg-[#121212]/90 px-3 py-2 backdrop-blur-xs sm:px-4 sm:py-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#888] sm:text-xs">
                Check-In Progress
              </span>
              <span className="text-xs font-bold text-emerald-400">{percentage}% Complete</span>
            </div>

            <div className="relative flex items-start justify-between gap-2 sm:gap-3">
              {/* Connecting track behind the 2 points */}
              <div className="absolute left-7 right-7 top-5 h-1.5 rounded-full bg-[#222] sm:left-10 sm:right-10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${percentage}%` }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full rounded-full bg-emerald-400"
                />
              </div>

              {points.map((point) => (
                <div
                  key={point.id}
                  className="relative z-10 flex w-[48%] flex-col items-center rounded-lg border border-[#222] bg-[#121212]/90 px-2 py-3 text-center backdrop-blur-xs sm:w-[46%] sm:px-3 sm:py-4"
                >
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition ${
                      point.checkedIn
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-[#333] bg-black text-[#777]'
                    }`}
                  >
                    {point.checkedIn ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                  </div>

                  <p className="mt-2.5 text-xs font-semibold text-white sm:text-sm">
                    {point.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#888]">{point.schedule}</p>
                  <span
                    className={`mt-2.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      point.checkedIn
                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#333] bg-black text-[#888]'
                    }`}
                  >
                    {point.checkedIn
                      ? `Present${point.checkedInAt ? ` · ${point.checkedInAt}` : ''}`
                      : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Right: Generated ID Card */}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5"
        >
          <UserIdCard application={application} team={team} />
        </motion.div>
      </div>
    </div>
  );
}
