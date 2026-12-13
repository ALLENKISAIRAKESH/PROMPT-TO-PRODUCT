import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowLeft, Check, ChevronRight, Layers, Lock, Trash2, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { useTheme } from '@/context/ThemeContext';
import { PROBLEM_STATEMENTS } from '../../data/hackathonData';
import type { ProblemStatement, TeamDetails } from '../../types/auth';

interface UserProblemStatementSectionProps {
  currentUserEmail: string;
  selectedProblemId: string | null;
  myTeam: TeamDetails | null;
  allTeams: TeamDetails[];
  problems?: ProblemStatement[];
  loading?: boolean;
  remoteTeamCounts?: Record<string, number>;
  onSelectProblem: (problemId: string) => void;
  onClearProblem?: () => void;
}

const DIFFICULTY_BADGE: Record<ProblemStatement['difficulty'], string> = {
  Beginner: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  Intermediate: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  Advanced: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
};

const DOMAIN_ACCENTS = ['#4285F4', '#34A853', '#FBBC05', '#EA4335'];

export function UserProblemStatementSection({
  currentUserEmail,
  selectedProblemId,
  myTeam,
  allTeams,
  problems,
  loading = false,
  remoteTeamCounts,
  onSelectProblem,
  onClearProblem,
}: UserProblemStatementSectionProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [openedProblem, setOpenedProblem] = useState<ProblemStatement | null>(null);
  const [justChosenId, setJustChosenId] = useState<string | null>(null);

  useEffect(() => {
    if (!justChosenId) return;
    const timer = window.setTimeout(() => setJustChosenId(null), 1300);
    return () => window.clearTimeout(timer);
  }, [justChosenId]);

  useEffect(() => {
    if (!openedProblem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenedProblem(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openedProblem]);

  const isTeamLead =
    myTeam !== null && myTeam.leadEmail.toLowerCase() === currentUserEmail.toLowerCase();
  const canSelect = myTeam !== null && isTeamLead && !selectedProblemId;

  const teamLeadName =
    myTeam?.members.find((m) => m.email?.toLowerCase() === myTeam.leadEmail.toLowerCase())
      ?.name ?? myTeam?.leadEmail;

  const catalog = problems !== undefined ? problems : PROBLEM_STATEMENTS;
  const selectedProblem =
    catalog.find((ps) => ps.id === selectedProblemId) ?? null;

  const getTeamsCountForProblem = (problemId: string) => {
    const remoteCount = remoteTeamCounts?.[problemId] ?? 0;
    const localCount = allTeams.filter((t) => t.problemStatementId === problemId).length;
    return Math.max(remoteCount, localCount);
  };

  /* ── ONCE SELECTED: SHOW ONLY THE CHOSEN PS ────────────────────── */
  if (selectedProblem) {
    const showChosenEffect = justChosenId === selectedProblem.id;

    return (
      <div className="relative space-y-6">
        <AnimatePresence>
          {showChosenEffect && (
            <motion.div
              key="ps-chosen-flash"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
            >
              {/* Spreading green radial flash */}
              <motion.div
                initial={{ scale: 0.1, opacity: 0.75 }}
                animate={{ scale: 4.5, opacity: 0 }}
                transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                className={`h-64 w-64 rounded-full blur-md ${
                  isLight ? 'bg-emerald-500/45' : 'bg-emerald-400/50'
                }`}
              />
              {/* Center green tick pop */}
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
                <span className="text-sm font-bold">Problem Statement Chosen</span>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222] pb-4">
          <div>
            <h3 className="text-xl font-bold text-white">Chosen Problem Statement</h3>
            {myTeam && (
              <p className="mt-1 text-xs text-[#888]">
                {myTeam.teamName} ({myTeam.teamCode})
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isTeamLead && onClearProblem && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDomain(null);
                  onClearProblem();
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-medium text-[#aaa] transition hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove PS (Testing)
              </button>
            )}
            <motion.span
              initial={showChosenEffect ? { scale: 0, opacity: 0 } : false}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 20, delay: showChosenEffect ? 0.25 : 0 }}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300"
            >
              <Check className="h-3.5 w-3.5" />
              Selected
            </motion.span>
          </div>
        </div>

        <motion.article
          initial={showChosenEffect ? { opacity: 0, y: 18, scale: 0.96 } : false}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, delay: showChosenEffect ? 0.2 : 0, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-xl border border-[#333] bg-black p-6 sm:p-8"
        >
          <DotMatrixBackground />

          <div className="relative z-10 space-y-5">
            <div className="rounded-lg border border-[#222] bg-[#121212]/90 p-5 backdrop-blur-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded border border-[#333] bg-black px-3 py-1 font-mono text-xs font-semibold text-[#ededed]">
                  {selectedProblem.code}
                </span>
                <span className="text-xs font-medium text-[#aaa]">{selectedProblem.domain}</span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${DIFFICULTY_BADGE[selectedProblem.difficulty]}`}
                >
                  {selectedProblem.difficulty}
                </span>
              </div>

              <h4 className="mt-4 text-2xl font-bold text-white">{selectedProblem.title}</h4>

              <div className="mt-4 border-t border-[#222] pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#888]">
                  Problem Description
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#ccc]">
                  {selectedProblem.description}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-[#222] bg-[#121212]/90 p-5 backdrop-blur-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#888]">
                Expected Deliverable
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#eee]">
                {selectedProblem.deliverable}
              </p>
            </div>
          </div>
        </motion.article>
      </div>
    );
  }

  /* ── SELECTION LIST VIEW ───────────────────────────────────────── */
  const handleChooseFromPopup = (problem: ProblemStatement) => {
    if (!canSelect) return;
    const taken = getTeamsCountForProblem(problem.id);
    if (taken >= problem.maxTeams) return;
    setJustChosenId(problem.id);
    onSelectProblem(problem.id);
    setOpenedProblem(null);
  };

  const openedTaken = openedProblem ? getTeamsCountForProblem(openedProblem.id) : 0;
  const openedIsFull = openedProblem ? openedTaken >= openedProblem.maxTeams : false;
  const openedFillPercent = openedProblem
    ? Math.min(100, Math.round((openedTaken / openedProblem.maxTeams) * 100))
    : 0;

  const domains = Array.from(new Set(catalog.map((ps) => ps.domain)));
  const visibleProblems = selectedDomain
    ? catalog.filter((ps) => ps.domain === selectedDomain)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222] pb-4">
        <div>
          <h3 className="text-lg font-bold text-white">
            {selectedDomain ? selectedDomain : 'Problem Statement Domains'}
          </h3>
          <p className="mt-0.5 text-xs text-[#888]">
            {selectedDomain
              ? 'Click any available card to open full details and choose your team\u2019s problem statement.'
              : 'Select a domain first to view its problem statements.'}
          </p>
        </div>
        {selectedDomain && (
          <button
            type="button"
            onClick={() => setSelectedDomain(null)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#666] hover:bg-[#1a1a1a] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Domains
          </button>
        )}
      </div>

      {!myTeam && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold text-amber-100">
              Team Required to Choose a Problem Statement
            </p>
            <p className="mt-0.5 text-xs text-amber-200/90">
              You have not created a team yet. Only a <strong>Team Leader</strong> can select a
              problem statement—please create your team in <strong>Home</strong> first. You can
              still click cards below to preview details.
            </p>
          </div>
        </div>
      )}

      {myTeam && !isTeamLead && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold text-amber-100">View-Only Access (Team Lead Only)</p>
            <p className="mt-0.5 text-xs text-amber-200/90">
              Only your Team Lead (<strong>{teamLeadName}</strong>) can choose the problem
              statement for <strong>{myTeam.teamName}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Domain Selection -> Domain Problem Statements */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#222] bg-black px-6 py-14 text-center">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#333] border-t-white" />
          <p className="mt-4 text-sm font-medium text-[#ccc]">Loading problem statements...</p>
        </div>
      ) : catalog.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#222] bg-black px-6 py-14 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#333] bg-[#121212] text-[#888]">
            <Layers className="h-5 w-5" />
          </span>
          <h4 className="mt-4 text-base font-bold text-white">
            Problem Statements Not Launched Yet
          </h4>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#888]">
            Problem statements are not launched yet. Please check back once the organizers publish them.
          </p>
        </div>
      ) : (
      <AnimatePresence mode="wait">
        {!selectedDomain ? (
          <motion.div
            key="domain-grid"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="grid gap-4 sm:grid-cols-2"
          >
            {domains.map((domain, idx) => {
              const domainProblems = catalog.filter((ps) => ps.domain === domain);
              const totalSlotsLeft = domainProblems.reduce(
                (acc, ps) => acc + Math.max(0, ps.maxTeams - getTeamsCountForProblem(ps.id)),
                0,
              );
              const accentColor = DOMAIN_ACCENTS[idx % DOMAIN_ACCENTS.length];

              return (
                <motion.button
                  key={domain}
                  type="button"
                  whileHover={{ y: -2, scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => setSelectedDomain(domain)}
                  className="group flex flex-col justify-between rounded-xl border border-[#222] bg-black p-5 text-left transition-colors hover:border-[#555] hover:bg-[#121212] cursor-pointer"
                >
                  <div className="w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#333] bg-[#121212]"
                        style={{ color: accentColor }}
                      >
                        <Layers className="h-4 w-4" />
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#333] bg-[#121212] px-2.5 py-0.5 text-[11px] font-medium text-[#aaa]">
                        {domainProblems.length}{' '}
                        {domainProblems.length === 1 ? 'Problem' : 'Problems'}
                      </span>
                    </div>

                    <h4 className="mt-4 text-base font-bold text-white">{domain}</h4>
                    <p className="mt-1 text-xs text-[#888]">
                      Explore challenges in {domain} and choose one for your team.
                    </p>
                  </div>

                  <div className="mt-4 flex w-full items-center justify-between border-t border-[#222] pt-3 text-xs">
                    <span className="text-[#aaa]">
                      {totalSlotsLeft} team {totalSlotsLeft === 1 ? 'slot' : 'slots'} open
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-white transition group-hover:translate-x-0.5">
                      View Problems
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key={`domain-ps-${selectedDomain}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="grid gap-4 md:grid-cols-2"
          >
            {visibleProblems.map((ps) => {
          const taken = getTeamsCountForProblem(ps.id);
          const remaining = Math.max(0, ps.maxTeams - taken);
          const isFull = remaining === 0;
          const fillPercent = Math.min(100, Math.round((taken / ps.maxTeams) * 100));

          return (
            <motion.article
              key={ps.id}
              role={isFull ? undefined : 'button'}
              tabIndex={isFull ? -1 : 0}
              whileHover={!isFull ? { y: -2, scale: 1.01 } : undefined}
              whileTap={!isFull ? { scale: 0.985 } : undefined}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => {
                if (!isFull) setOpenedProblem(ps);
              }}
              onKeyDown={(e) => {
                if (!isFull && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  setOpenedProblem(ps);
                }
              }}
              className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                isFull
                  ? 'border-[#222] bg-[#0a0a0a] opacity-55 cursor-not-allowed'
                  : 'border-[#222] bg-black hover:border-[#555] hover:bg-[#121212] cursor-pointer'
              }`}
            >
                <div className="w-full">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-[#333] bg-[#121212] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#ededed]">
                        {ps.code}
                      </span>
                      <span className="text-xs text-[#888]">{ps.domain}</span>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${DIFFICULTY_BADGE[ps.difficulty]}`}
                    >
                      {ps.difficulty}
                    </span>
                  </div>

                  <h4 className="mt-3 text-base font-bold text-white">{ps.title}</h4>
                  <div className="mt-2.5 whitespace-pre-line text-xs leading-relaxed text-[#bbb]">
                    {ps.description}
                  </div>
                </div>

                <div className="mt-4 w-full space-y-2.5 border-t border-[#222] pt-3 text-xs">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          isFull ? 'text-rose-400' : 'text-[#aaa]'
                        }`}
                      >
                        <Users className="h-3.5 w-3.5" />
                        {taken} / {ps.maxTeams} chosen
                      </span>
                      <span className={isFull ? 'font-semibold text-rose-400' : 'text-[#888]'}>
                        {isFull ? 'Full' : `${remaining} left`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#222]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isFull ? 'bg-rose-500' : 'bg-[#ededed]'
                        }`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end">
                    {isFull ? (
                      <span className="inline-flex items-center gap-1 font-medium text-rose-400">
                        <Lock className="h-3 w-3" />
                        Slots Full
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenedProblem(ps);
                        }}
                        className="font-medium text-[#ededed] hover:underline cursor-pointer"
                      >
                        View &amp; Choose &rarr;
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
          );
        })}
          </motion.div>
        )}
      </AnimatePresence>
      )}

      {/* Full-Screen Popup Modal with Margins */}
      {createPortal(
        <AnimatePresence>
          {openedProblem && (
            <motion.div
              key={openedProblem.id}
              role="dialog"
              aria-modal="true"
              aria-labelledby="ps-modal-title"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setOpenedProblem(null)}
              className="fixed inset-0 z-[9999] flex items-center justify-center bg-black p-3 sm:p-10 md:p-12"
            >
              <DotMatrixBackground />

              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 24 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 16 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative z-[2] flex h-full w-full flex-col justify-between overflow-y-auto rounded-2xl border border-[#333] bg-[#121212] p-4 text-white shadow-2xl sm:p-10"
              >
                <button
                  type="button"
                  onClick={() => setOpenedProblem(null)}
                  aria-label="Close problem details"
                  className="absolute right-5 top-5 rounded-md border border-[#333] bg-black p-2 text-[#aaa] transition hover:border-[#666] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>

              <div className="w-full space-y-5 pr-10">
                <div className="rounded-xl border border-[#222] bg-black/90 p-5 backdrop-blur-xs sm:p-6">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded border border-[#333] bg-[#121212] px-3 py-1 font-mono text-xs font-semibold text-[#ededed]">
                      {openedProblem.code}
                    </span>
                    <span className="text-xs font-medium text-[#aaa]">{openedProblem.domain}</span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${DIFFICULTY_BADGE[openedProblem.difficulty]}`}
                    >
                      {openedProblem.difficulty}
                    </span>
                  </div>

                  <h4 id="ps-modal-title" className="mt-4 text-2xl font-bold text-white sm:text-3xl">
                    {openedProblem.title}
                  </h4>

                  <div className="mt-5 border-t border-[#222] pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#888]">
                      Problem Description
                    </p>
                    <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#ccc] sm:text-base">
                      {openedProblem.description}
                    </div>
                  </div>
                </div>

                <div className="w-full rounded-xl border border-[#222] bg-black/90 p-5 backdrop-blur-xs">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#888]">
                    Participant Preparation and Development Guidelines
                  </p>
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#ccc] sm:text-sm">
                    <li>
                      <strong className="text-white">Resource Preparation:</strong> Participants must arrange the required datasets, reference materials, API keys, software and service access before the event.
                    </li>
                    <li>
                      <strong className="text-white">Technology Requirements:</strong> Participants should meaningfully utilize Google developer tools, such as Google AI Studio, Antigravity, Stitch, Gemini Canvas, Jules, AppSheet, Apps Script, Colab, Android Studio, Flutter, Firebase, Gemini API and Google Cloud, or any Google-developed tools. Additional technologies are permitted.
                    </li>
                    <li>
                      <strong className="text-white">Development Scope:</strong> Teams may introduce additional features, creative approaches and technical innovations while addressing the core problem statement.
                    </li>
                    <li>
                      <strong className="text-white">Originality:</strong> Research and environment setup are permitted beforehand, but primary product development must take place during the event. Pre-built projects are not permitted.
                    </li>
                    <li>
                      <strong className="text-white">Final Deliverable:</strong> Teams must develop and demonstrate a functional prototype within the allotted time and complete all mandatory requirements mentioned in the Project Submission Checklist.
                    </li>
                    <li>
                      <strong className="text-white">Learning and Innovation:</strong> Participants are encouraged to explore, experiment, collaborate and develop their products to the maximum extent of their capabilities.
                    </li>
                  </ul>
                </div>

                <div className="w-full space-y-2 rounded-xl border border-[#222] bg-black/90 px-4 py-3.5 text-xs backdrop-blur-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#888]">Chosen Progress</span>
                    <span
                      className={`font-semibold ${
                        openedIsFull ? 'text-rose-400' : 'text-emerald-300'
                      }`}
                    >
                      {openedTaken} / {openedProblem.maxTeams} teams chosen
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#222]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        openedIsFull ? 'bg-rose-500' : 'bg-[#ededed]'
                      }`}
                      style={{ width: `${openedFillPercent}%` }}
                    />
                  </div>
                </div>

                {!canSelect && (
                  <div className="flex w-full items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                    <Lock className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      {!myTeam
                        ? 'Create your team on Home first. Only Team Leaders can choose a problem statement.'
                        : `Only Team Lead (${teamLeadName}) can choose a problem statement.`}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[#222] pt-5">
                <button
                  type="button"
                  onClick={() => setOpenedProblem(null)}
                  className="rounded-md border border-[#333] px-5 py-2.5 text-xs font-medium text-[#ccc] transition hover:border-[#666] hover:text-white cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={!canSelect || openedIsFull}
                  onClick={() => handleChooseFromPopup(openedProblem)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-5 py-2.5 text-xs font-semibold transition ${
                    !canSelect || openedIsFull
                      ? 'border border-[#333] bg-[#1a1a1a] text-[#666] cursor-not-allowed'
                      : 'bg-[#ededed] text-black hover:bg-white cursor-pointer'
                  }`}
                >
                  {openedIsFull ? 'Slot Limit Reached' : 'Choose Problem Statement'}
                </button>
              </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
