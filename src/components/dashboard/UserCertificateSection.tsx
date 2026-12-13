import { ArrowRight, Award, Check, Download, Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { ParticipantCertificatesPanel } from '@/features/certificates/ParticipantCertificatesPanel';
import { isSupabaseConfigured } from '@/lib/supabase';
import { EVENT_INFO } from '../../data/hackathonData';
import type {
  AttendanceCheckpoint,
  HackerApplication,
  ProblemStatement,
  ProjectSubmission,
  TeamDetails,
  UserDashboardSection,
} from '../../types/auth';

interface UserCertificateSectionProps {
  application: HackerApplication;
  team: TeamDetails | null;
  selectedProblem: ProblemStatement | null;
  submission: ProjectSubmission | null;
  checkpoints: AttendanceCheckpoint[];
  onNavigateSection: (section: UserDashboardSection) => void;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function UserCertificateSection({
  application,
  team,
  selectedProblem,
  submission,
  checkpoints,
  onNavigateSection,
}: UserCertificateSectionProps) {
  if (isSupabaseConfigured) {
    return <ParticipantCertificatesPanel hasSubmitted={Boolean(submission)} />;
  }

  const [isDemoUnlocked, setIsDemoUnlocked] = useState(false);
  const certificateId = `CERT-HS2026-${(application.rollNo || application.id.slice(-4)).toUpperCase()}`;
  const branchSec = [application.branch, application.section ? `Sec ${application.section}` : '']
    .filter(Boolean)
    .join(' · ');

  const attendanceDone = checkpoints.filter((c) => c.checkedIn).length;
  const isAttendanceDone =
    checkpoints.length > 0 && attendanceDone === checkpoints.length;
  const isTeamDone = Boolean(team && team.isFormed);
  const isProblemDone = Boolean(selectedProblem);
  const isSubmissionDone = submission !== null;

  const rawSteps: {
    label: string;
    shortStatus: string;
    rawDone: boolean;
    targetSection: UserDashboardSection;
  }[] = [
    {
      label: 'Team Formation',
      shortStatus: isTeamDone ? 'Formed' : 'Pending',
      rawDone: isTeamDone,
      targetSection: 'overview',
    },
    {
      label: 'Attendance',
      shortStatus: `${attendanceDone}/${checkpoints.length}`,
      rawDone: isAttendanceDone,
      targetSection: 'attendance',
    },
    {
      label: 'Problem Statement',
      shortStatus: isProblemDone ? selectedProblem!.code : 'Pending',
      rawDone: isProblemDone,
      targetSection: 'problems',
    },
    {
      label: 'Submission',
      shortStatus: isSubmissionDone ? 'Submitted' : 'Pending',
      rawDone: isSubmissionDone,
      targetSection: 'submission',
    },
  ];

  // Sequential progression: a checkpoint is only marked completed/unlocked once all previous ones are completed
  let prevCompleted = true;
  const steps = rawSteps.map((step) => {
    const done = prevCompleted && step.rawDone;
    const isCurrent = prevCompleted && !step.rawDone;
    const isLocked = !prevCompleted;
    prevCompleted = done;
    return {
      ...step,
      done,
      isCurrent,
      isLocked,
    };
  });

  const completedSteps = steps.filter((item) => item.done).length;
  const allCheckpointsDone = completedSteps === steps.length;
  const activeStep = steps.find((item) => item.isCurrent) ?? null;
  const isUnlocked = allCheckpointsDone || isDemoUnlocked;
  const trackFillPercent =
    steps.length > 1
      ? isUnlocked
        ? 100
        : Math.round((completedSteps / (steps.length - 1)) * 100)
      : 0;

  const recipients =
    team && team.members.length > 0
      ? team.members.map((m) => ({
          id: m.id,
          name: m.name,
          rollNo: m.rollNo || 'N/A',
          branchSection: m.branchSection && m.branchSection !== 'N/A' ? m.branchSection : '',
          role: m.email?.toLowerCase() === team.leadEmail.toLowerCase() ? 'Team Lead' : 'Member',
          certificateId: `CERT-HS2026-${(m.rollNo || m.id.slice(-4)).replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}`,
        }))
      : [
          {
            id: application.id,
            name: application.name,
            rollNo: application.rollNo || 'N/A',
            branchSection: branchSec,
            role: 'Team Lead',
            certificateId,
          },
        ];

  const handleDownloadCertificate = (recipient: (typeof recipients)[number]) => {
    if (!isUnlocked) return;
    const teamLine = team ? `representing Team ${team.teamName} (${team.teamCode})` : 'as a participant';
    const projectLine = submission
      ? `for building "${submission.projectTitle}"`
      : selectedProblem
        ? `working on ${selectedProblem.code}: ${selectedProblem.title}`
        : `during the 48-hour hackathon sprint`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="680" viewBox="0 0 1000 680">
  <rect width="1000" height="680" fill="#080808"/>
  <rect x="24" y="24" width="952" height="632" rx="16" fill="#0e0e0e" stroke="#333333" stroke-width="2"/>
  <rect x="38" y="38" width="924" height="604" rx="12" fill="none" stroke="#222222" stroke-width="1"/>
  <circle cx="500" cy="96" r="26" fill="#141414" stroke="#444444" stroke-width="1.5"/>
  <text x="500" y="102" fill="#ffffff" font-family="Arial, sans-serif" font-size="16" font-weight="bold" text-anchor="middle">HS</text>
  <text x="500" y="156" fill="#888888" font-family="Arial, sans-serif" font-size="13" letter-spacing="4" text-anchor="middle">${escapeXml(EVENT_INFO.name.toUpperCase())}</text>
  <text x="500" y="210" fill="#ffffff" font-family="Georgia, serif" font-size="40" font-weight="bold" text-anchor="middle">Certificate of Participation</text>
  <line x1="340" y1="232" x2="660" y2="232" stroke="#333333"/>
  <text x="500" y="276" fill="#aaaaaa" font-family="Arial, sans-serif" font-size="15" text-anchor="middle">This certificate is proudly presented to</text>
  <text x="500" y="336" fill="#ededed" font-family="Georgia, serif" font-size="38" font-weight="bold" text-anchor="middle">${escapeXml(recipient.name)}</text>
  <text x="500" y="372" fill="#888888" font-family="Arial, sans-serif" font-size="14" text-anchor="middle">Roll No: ${escapeXml(recipient.rollNo)}${recipient.branchSection ? `  ·  ${escapeXml(recipient.branchSection)}` : ''}</text>
  <text x="500" y="424" fill="#cccccc" font-family="Arial, sans-serif" font-size="16" text-anchor="middle">${escapeXml(teamLine)}</text>
  <text x="500" y="454" fill="#cccccc" font-family="Arial, sans-serif" font-size="16" text-anchor="middle">${escapeXml(projectLine)}</text>
  <text x="500" y="486" fill="#888888" font-family="Arial, sans-serif" font-size="13" text-anchor="middle">${escapeXml(EVENT_INFO.dates)}  ·  ${escapeXml(EVENT_INFO.location)}</text>
  <line x1="120" y1="556" x2="340" y2="556" stroke="#333333"/>
  <text x="230" y="580" fill="#888888" font-family="Arial, sans-serif" font-size="12" text-anchor="middle">HackSphere Organizing Committee</text>
  <line x1="660" y1="556" x2="880" y2="556" stroke="#333333"/>
  <text x="770" y="580" fill="#888888" font-family="Arial, sans-serif" font-size="12" text-anchor="middle">Lead Faculty Coordinator</text>
  <text x="500" y="618" fill="#666666" font-family="monospace" font-size="12" text-anchor="middle">Certificate ID: ${escapeXml(recipient.certificateId)}</text>
</svg>`;

    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${recipient.certificateId}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-col justify-between gap-2 border-b border-[#222] pb-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-lg font-bold text-white">Certificate</h3>
          <p className="text-xs text-[#888]">
            Complete each checkpoint in order to unlock and download your {EVENT_INFO.name}{' '}
            certificate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {!allCheckpointsDone && (
            <button
              type="button"
              onClick={() => setIsDemoUnlocked((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-3 py-2 text-xs font-semibold text-[#ccc] transition hover:border-[#666] hover:text-white cursor-pointer"
            >
              {isDemoUnlocked ? 'Lock Demo' : 'Demo Unlock'}
            </button>
          )}

          <button
            type="button"
            disabled={!isUnlocked}
            onClick={() => handleDownloadCertificate(recipients[0])}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition ${
              isUnlocked
                ? 'bg-[#ededed] text-black hover:bg-white cursor-pointer'
                : 'border border-[#333] bg-[#1a1a1a] text-[#666] cursor-not-allowed'
            }`}
          >
            {isUnlocked ? (
              <>
                <Download className="h-3.5 w-3.5" />
                Download Lead Certificate
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                Locked ({completedSteps}/{steps.length})
              </>
            )}
          </button>
        </div>
      </div>

      {/* Sequential 4-Checkpoint Progress Bar */}
      <div className="space-y-3 rounded-xl border border-[#222] bg-black p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-[#888]">
            Completion Checkpoints
          </span>
          <span className={isUnlocked ? 'font-semibold text-emerald-300' : 'font-semibold text-white'}>
            {completedSteps} / {steps.length} Completed
          </span>
        </div>

        <div className="relative pb-0.5">
          <div className="relative grid grid-cols-4 items-start gap-1 sm:flex sm:justify-between sm:gap-0">
            {/* Connecting track behind checkpoints */}
            <div className="absolute left-6 right-6 top-4 h-1 rounded-full bg-[#222] sm:left-10 sm:right-10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isUnlocked ? 'bg-emerald-400' : 'bg-[#ededed]'
                }`}
                style={{ width: `${Math.min(100, trackFillPercent)}%` }}
              />
            </div>

            {steps.map((step, index) => (
              <button
                key={step.label}
                type="button"
                disabled={!step.isCurrent}
                onClick={() => {
                  if (step.isCurrent) onNavigateSection(step.targetSection);
                }}
                title={
                  step.done
                    ? `${step.label}: Completed`
                    : step.isCurrent
                      ? `Go to ${step.label}`
                      : `Complete ${steps[index - 1]?.label ?? 'previous step'} first`
                }
                className={`relative z-10 flex flex-col items-center px-1 text-center ${
                  step.isCurrent
                    ? 'cursor-pointer group'
                    : step.done
                      ? 'cursor-default'
                      : 'cursor-not-allowed opacity-55'
                }`}
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition ${
                    step.done
                      ? 'border-emerald-400 bg-emerald-400 text-black'
                      : step.isCurrent
                        ? 'border-[#ededed] bg-[#1a1a1a] text-white ring-4 ring-white/10 group-hover:bg-[#242424]'
                        : 'border-[#333] bg-[#121212] text-[#666]'
                  }`}
                >
                  {step.done ? (
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  ) : step.isLocked ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    index + 1
                  )}
                </div>

                <span
                  className={`mt-1.5 text-[10px] leading-tight font-semibold sm:text-xs ${
                    step.isLocked ? 'text-[#777]' : 'text-white'
                  }`}
                >
                  {step.label}
                </span>
                <span
                  className={`text-[10px] font-medium ${
                    step.done
                      ? 'text-emerald-300'
                      : step.isCurrent
                        ? 'text-[#ededed]'
                        : 'text-[#666]'
                  }`}
                >
                  {step.done ? 'Completed' : step.isCurrent ? step.shortStatus : 'Locked'}
                </span>
              </button>
            ))}
          </div>
        </div>

        {activeStep && (
          <div className="flex flex-col justify-between gap-2 rounded-lg border border-[#222] bg-[#121212] px-3.5 py-2 sm:flex-row sm:items-center">
            <p className="text-xs text-[#bbb]">
              Current step:{' '}
              <strong className="text-white">{activeStep.label}</strong>
            </p>
            <button
              type="button"
              onClick={() => onNavigateSection(activeStep.targetSection)}
              className="inline-flex items-center gap-1.5 self-start rounded-md bg-[#ededed] px-3 py-1 text-xs font-semibold text-black transition hover:bg-white sm:self-auto cursor-pointer"
            >
              Go to {activeStep.label}
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* Certificates (Locked Overlay until all checkpoints done, then all team members' certificates) */}
      {!isUnlocked ? (
        <div className="relative overflow-hidden rounded-2xl border border-[#333] bg-[#0a0a0a] p-4 sm:p-5">
          <DotMatrixBackground />

          <div className="pointer-events-none relative z-10 select-none rounded-xl border border-[#2a2a2a] bg-[#121212]/90 px-5 py-5 text-center opacity-30 blur-[3px] backdrop-blur-xs transition sm:px-8 sm:py-6">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full border border-[#333] bg-black text-xs font-bold text-white">
              HS
            </div>

            <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#888]">
              {EVENT_INFO.name}
            </p>

            <h4 className="mt-1.5 flex items-center justify-center gap-2 text-lg font-bold tracking-tight text-white sm:text-2xl">
              <Award className="h-5 w-5 text-[#ededed]" />
              <span>Certificate of Participation</span>
            </h4>

            <div className="mx-auto my-2.5 h-px w-36 bg-[#2a2a2a]" />

            <p className="text-[11px] text-[#999]">This certificate is proudly presented to</p>

            <p className="mt-1 text-xl font-bold tracking-tight text-[#ededed] sm:text-2xl">
              {application.name}
            </p>

            <p className="mt-1 text-[11px] text-[#888]">
              Roll No: <span className="font-mono text-[#ccc]">{application.rollNo || 'N/A'}</span>
              {branchSec ? ` · ${branchSec}` : ''}
            </p>
          </div>

          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/55 p-6 text-center backdrop-blur-[1px]">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#444] bg-[#121212] text-white shadow-lg">
              <Lock className="h-5 w-5" />
            </div>
            <h4 className="mt-3 text-base font-bold text-white sm:text-lg">Certificates Locked</h4>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#bbb]">
              {activeStep
                ? `Complete "${activeStep.label}" next to advance to the following checkpoint.`
                : `Complete all ${steps.length} checkpoints above to unlock certificates for all team members.`}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-white">
              Team Certificates ({recipients.length})
            </h4>
            <span className="text-xs text-[#888]">
              Generated for all members of {team?.teamName ?? 'your team'}
            </span>
          </div>

          <div className="space-y-4">
            {recipients.map((recipient) => (
              <div
                key={recipient.id}
                className="relative overflow-hidden rounded-2xl border border-[#333] bg-[#0a0a0a] p-4 sm:p-5"
              >
                <DotMatrixBackground />

                <div className="relative z-10 rounded-xl border border-[#2a2a2a] bg-[#121212]/90 px-3.5 py-4 text-center backdrop-blur-xs transition sm:px-8 sm:py-6">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-[#333] bg-black px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#ccc]">
                      {recipient.role}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDownloadCertificate(recipient)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#ededed] px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-white cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>

                  <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full border border-[#333] bg-black text-xs font-bold text-white">
                    HS
                  </div>

                  <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#888]">
                    {EVENT_INFO.name}
                  </p>

                  <h4 className="mt-1.5 flex items-center justify-center gap-2 text-lg font-bold tracking-tight text-white sm:text-2xl">
                    <Award className="h-5 w-5 text-[#ededed]" />
                    <span>Certificate of Participation</span>
                  </h4>

                  <div className="mx-auto my-2.5 h-px w-36 bg-[#2a2a2a]" />

                  <p className="text-[11px] text-[#999]">This certificate is proudly presented to</p>

                  <p className="mt-1 text-xl font-bold tracking-tight text-[#ededed] sm:text-2xl">
                    {recipient.name}
                  </p>

                  <p className="mt-1 text-[11px] text-[#888]">
                    Roll No: <span className="font-mono text-[#ccc]">{recipient.rollNo}</span>
                    {recipient.branchSection ? ` · ${recipient.branchSection}` : ''}
                  </p>

                  <p className="mx-auto mt-2.5 max-w-lg text-xs leading-relaxed text-[#bbb]">
                    {team
                      ? `Representing Team ${team.teamName} (${team.teamCode})`
                      : 'For active participation'}
                    {submission
                      ? ` and submitting "${submission.projectTitle}"`
                      : selectedProblem
                        ? ` on ${selectedProblem.code} — ${selectedProblem.title}`
                        : ''}{' '}
                    during {EVENT_INFO.name} ({EVENT_INFO.dates}).
                  </p>

                  <div className="mt-5 grid gap-4 border-t border-[#222] pt-4 sm:grid-cols-3 sm:items-end">
                    <div>
                      <div className="mx-auto mb-1 h-px w-28 bg-[#333]" />
                      <p className="text-[10px] text-[#888]">Organizing Committee</p>
                    </div>

                    <div className="inline-flex items-center justify-center gap-1.5 font-mono text-[10px] text-[#aaa]">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                      <span>{recipient.certificateId}</span>
                    </div>

                    <div>
                      <div className="mx-auto mb-1 h-px w-28 bg-[#333]" />
                      <p className="text-[10px] text-[#888]">Faculty Coordinator</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
