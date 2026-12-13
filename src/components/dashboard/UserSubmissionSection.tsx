import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Pencil,
  UploadCloud,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { useTheme } from '@/context/ThemeContext';
import type { ProblemStatement, ProjectSubmission, TeamDetails } from '../../types/auth';

interface UserSubmissionSectionProps {
  submission: ProjectSubmission | null;
  selectedProblem: ProblemStatement | null;
  myTeam: TeamDetails | null;
  onSaveSubmission: (next: ProjectSubmission) => void;
  onGoToProblems: () => void;
}

export function UserSubmissionSection({
  submission,
  selectedProblem,
  myTeam,
  onSaveSubmission,
  onGoToProblems,
}: UserSubmissionSectionProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [isEditing, setIsEditing] = useState(!submission);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [projectTitle, setProjectTitle] = useState(submission?.projectTitle ?? '');
  const [githubUrl, setGithubUrl] = useState(submission?.githubUrl ?? '');
  const [demoUrl, setDemoUrl] = useState(submission?.demoUrl ?? '');
  const [presentationUrl, setPresentationUrl] = useState(submission?.presentationUrl ?? '');
  const [summary, setSummary] = useState(submission?.summary ?? '');

  useEffect(() => {
    setProjectTitle(submission?.projectTitle ?? '');
    setGithubUrl(submission?.githubUrl ?? '');
    setDemoUrl(submission?.demoUrl ?? '');
    setPresentationUrl(submission?.presentationUrl ?? '');
    setSummary(submission?.summary ?? '');
    setIsEditing(!submission);
  }, [submission]);

  useEffect(() => {
    if (!justSubmitted) return;
    const timer = window.setTimeout(() => setJustSubmitted(false), 1400);
    return () => window.clearTimeout(timer);
  }, [justSubmitted]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedProblem || !projectTitle.trim() || !githubUrl.trim() || !summary.trim()) return;

    setJustSubmitted(true);
    onSaveSubmission({
      projectTitle: projectTitle.trim(),
      problemStatementId: selectedProblem.id,
      problemCode: selectedProblem.code,
      problemTitle: selectedProblem.title,
      problemDomain: selectedProblem.domain,
      teamName: myTeam?.teamName,
      teamCode: myTeam?.teamCode,
      githubUrl: githubUrl.trim(),
      demoUrl: demoUrl.trim(),
      presentationUrl: presentationUrl.trim() || undefined,
      summary: summary.trim(),
      submittedAt: new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
    });
    setIsEditing(false);
  };

  const displayCode = selectedProblem?.code ?? submission?.problemCode;
  const displayTitle = selectedProblem?.title ?? submission?.problemTitle;
  const displayDomain = selectedProblem?.domain ?? submission?.problemDomain;
  const displayTeam = myTeam
    ? `${myTeam.teamName} (${myTeam.teamCode})`
    : submission?.teamName
      ? `${submission.teamName}${submission.teamCode ? ` (${submission.teamCode})` : ''}`
      : null;

  return (
    <div className="relative space-y-6">
      <AnimatePresence>
        {justSubmitted && (
          <motion.div
            key="project-submitted-flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
          >
            <motion.div
              initial={{ scale: 0.1, opacity: 0.75 }}
              animate={{ scale: 4.5, opacity: 0 }}
              transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
              className={`h-64 w-64 rounded-full blur-md ${
                isLight ? 'bg-emerald-500/45' : 'bg-emerald-400/50'
              }`}
            />
            <motion.div
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: [0.3, 1.15, 1], opacity: [0, 1, 1] }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className={`absolute flex flex-col items-center gap-2 rounded-2xl border px-6 py-5 shadow-2xl ${
                isLight
                  ? 'border-black bg-white text-[#052e16]'
                  : 'border-emerald-400 bg-[#052e16]/95 text-white'
              }`}
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full shadow-lg ${
                  isLight ? 'bg-[#16a34a] text-white' : 'bg-emerald-400 text-black'
                }`}
              >
                <Check className="h-8 w-8 stroke-[3]" />
              </span>
              <span className="text-sm font-bold">Your Project is Submitted!</span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col justify-between gap-3 border-b border-[#222] pb-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-lg font-bold text-white">Project Submission</h3>
          <p className="text-xs text-[#888]">
            Only one submission is allowed per team. You can edit your submission anytime before the
            deadline.
          </p>
        </div>

        {submission && !isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-[#333] bg-black px-3.5 py-2 text-xs font-semibold text-[#ccc] hover:border-[#666] hover:text-white sm:self-auto cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Submission
          </button>
        )}
      </div>

      {/* Pulled Problem Statement Details */}
      {selectedProblem || (submission && displayTitle) ? (
        <div className="relative overflow-hidden rounded-xl border border-[#333] bg-black p-4 sm:p-5">
          <DotMatrixBackground />

          <div className="relative z-10 rounded-lg border border-[#222] bg-[#121212]/90 p-4 backdrop-blur-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <FileText className="h-4 w-4 text-[#ededed]" />
                <span className="text-xs font-semibold uppercase tracking-wider text-[#888]">
                  Selected Problem Statement
                </span>
              </div>
              {displayTeam && (
                <span className="rounded border border-[#333] bg-black px-2.5 py-0.5 text-[11px] font-medium text-[#ccc]">
                  {displayTeam}
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {displayCode && (
                <span className="rounded border border-[#333] bg-black px-2.5 py-0.5 font-mono text-xs font-semibold text-[#ededed]">
                  {displayCode}
                </span>
              )}
              {displayDomain && <span className="text-xs text-[#888]">{displayDomain}</span>}
            </div>
            <h4 className="mt-2 text-base font-bold text-white">{displayTitle}</h4>
            {selectedProblem && (
              <p className="mt-1.5 text-xs leading-relaxed text-[#aaa]">
                <span className="font-semibold text-white">Expected Deliverable:</span>{' '}
                {selectedProblem.deliverable}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div
          role="alert"
          className="flex flex-col justify-between gap-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-amber-100">No Problem Statement Selected Yet</p>
              <p className="mt-0.5 text-xs text-amber-200/90">
                Your team needs to choose a problem statement before submitting your project.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToProblems}
            className="shrink-0 self-start rounded-md bg-[#ededed] px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-white sm:self-auto cursor-pointer"
          >
            Choose Problem Statement
          </button>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {submission && !isEditing ? (
          <motion.div
            key="submitted-card"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4"
          >
            <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Project submitted on{' '}
                <span className="font-semibold text-white">{submission.submittedAt}</span>
              </span>
            </div>

            <div className="space-y-4 rounded-lg border border-[#222] bg-black p-5">
              <h4 className="text-base font-bold text-white">{submission.projectTitle}</h4>

              <p className="text-sm leading-relaxed text-[#aaa]">{submission.summary}</p>

              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href={submission.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-medium text-white hover:border-[#666]"
                >
                  GitHub Repository
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                {submission.demoUrl && (
                  <a
                    href={submission.demoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-medium text-white hover:border-[#666]"
                  >
                    Live Demo / Video
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {submission.presentationUrl && (
                  <a
                    href={submission.presentationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-medium text-white hover:border-[#666]"
                  >
                    Presentation / Deck
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="submission-form"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={handleSubmit}
            className="space-y-4"
          >
          <div>
            <label htmlFor="sub-title" className="block text-xs font-medium text-[#aaa]">
              Project Title
            </label>
            <input
              id="sub-title"
              type="text"
              required
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="e.g. EcoGrid Copilot"
              className="mt-1.5 w-full rounded-md border border-[#333] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sub-github" className="block text-xs font-medium text-[#aaa]">
                GitHub Repo URL
              </label>
              <input
                id="sub-github"
                type="url"
                required
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/team/project"
                className="mt-1.5 w-full rounded-md border border-[#333] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sub-demo" className="block text-xs font-medium text-[#aaa]">
                Live Demo / Video URL <span className="text-[#666]">(optional)</span>
              </label>
              <input
                id="sub-demo"
                type="url"
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
                placeholder="https://your-demo-link.com"
                className="mt-1.5 w-full rounded-md border border-[#333] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sub-deck" className="block text-xs font-medium text-[#aaa]">
              Presentation / Docs URL <span className="text-[#666]">(optional)</span>
            </label>
            <input
              id="sub-deck"
              type="url"
              value={presentationUrl}
              onChange={(e) => setPresentationUrl(e.target.value)}
              placeholder="https://docs.google.com/presentation/..."
              className="mt-1.5 w-full rounded-md border border-[#333] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="sub-summary" className="block text-xs font-medium text-[#aaa]">
              Project Summary
            </label>
            <textarea
              id="sub-summary"
              rows={3}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Explain what your project solves and how it works..."
              className="mt-1.5 w-full rounded-md border border-[#333] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!selectedProblem}
              className="inline-flex items-center gap-2 rounded-md bg-[#ededed] px-5 py-2.5 text-sm font-medium text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <UploadCloud className="h-4 w-4" />
              {submission ? 'Update Submission' : 'Submit Project'}
            </button>
            {submission && (
              <button
                type="button"
                onClick={() => {
                  setProjectTitle(submission?.projectTitle ?? '');
                  setGithubUrl(submission?.githubUrl ?? '');
                  setDemoUrl(submission?.demoUrl ?? '');
                  setPresentationUrl(submission?.presentationUrl ?? '');
                  setSummary(submission?.summary ?? '');
                  setIsEditing(false);
                }}
                className="rounded-md border border-[#333] px-4 py-2.5 text-sm font-medium text-[#aaa] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
