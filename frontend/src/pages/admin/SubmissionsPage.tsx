import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  Save,
  Search,
  ShieldAlert,
  Star,
  Unlock,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Dialog } from '../../components/ui/dialog';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { isPrimaryOrganizer } from '../../config/primaryOrganizer';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import { useHackathonTimer } from '../../contexts/TimerContext';
import { formatDateTime } from '../../lib/utils';
import { evaluationService } from '../../services/evaluationService';
import { problemsService } from '../../services/problemsService';
import { submissionsService, type SubmissionTeamRow } from '../../services/submissionsService';
import { timerService } from '../../services/timerService';
import type { Evaluation, EvaluationCriterion, Judge, ProblemStatement } from '../../types/admin';

type TeamStatusFilter =
  | 'all'
  | 'submitted'
  | 'late'
  | 'not_submitted'
  | 'evaluated'
  | 'pending_eval';

interface DomainCardStat {
  domain: string;
  problemCount: number;
  teamCount: number;
  submittedCount: number;
  evaluatedCount: number;
}

interface ProblemGroup {
  problem: ProblemStatement | null;
  rows: SubmissionTeamRow[];
}

export function SubmissionsPage() {
  const { toast } = useToast();
  const { admin } = useAdminAuth();
  const { timerState } = useHackathonTimer();
  const isPrimary = isPrimaryOrganizer(admin?.email);
  const submissionsLocked = Boolean(timerState.admin_submissions_locked);
  const [lockedPopupDismissed, setLockedPopupDismissed] = useState(false);

  useEffect(() => {
    if (submissionsLocked && !isPrimary) {
      setLockedPopupDismissed(false);
    }
  }, [submissionsLocked, isPrimary]);

  const [rows, setRows] = useState<SubmissionTeamRow[]>([]);
  const [problems, setProblems] = useState<ProblemStatement[]>([]);
  const [judges, setJudges] = useState<Judge[]>([]);
  const [criteria, setCriteria] = useState<EvaluationCriterion[]>([]);
  const [evaluationsByTeam, setEvaluationsByTeam] = useState<Record<string, Evaluation[]>>({});

  // Master-detail selection state
  // null = nothing selected; 'all' = All Domains; otherwise domain name
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<TeamStatusFilter>('all');
  const [search, setSearch] = useState('');

  // Evaluation form state
  const [selectedJudgeId, setSelectedJudgeId] = useState<string>('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [comments, setComments] = useState('');
  const [addingJudge, setAddingJudge] = useState(false);
  const [newJudgeName, setNewJudgeName] = useState('');
  const [newJudgeExpertise, setNewJudgeExpertise] = useState('');

  // Screenshot lightbox
  const [lightbox, setLightbox] = useState<{ title: string; url: string; team: string } | null>(
    null,
  );

  const reload = () => {
    const nextRows = submissionsService.listAllTeamRows();
    const nextProblems = problemsService.list();
    const nextJudges = evaluationService.getJudges();
    const nextCriteria = evaluationService.getCriteria();

    const evalMap: Record<string, Evaluation[]> = {};
    for (const r of nextRows) {
      evalMap[r.team.id] = evaluationService.getEvaluationsForTeam(r.team.id);
    }

    setRows(nextRows);
    setProblems(nextProblems);
    setJudges(nextJudges);
    setCriteria(nextCriteria);
    setEvaluationsByTeam(evalMap);
    setSelectedJudgeId((prev) => {
      if (prev && nextJudges.some((j) => j.id === prev)) return prev;
      return nextJudges[0]?.id ?? '';
    });
  };

  useEffect(() => {
    reload();
    return submissionsService.subscribe(reload);
  }, []);

  // Domain cards stats
  const domainStats = useMemo<DomainCardStat[]>(() => {
    const map = new Map<string, { problems: Set<string>; rows: SubmissionTeamRow[] }>();

    for (const ps of problems) {
      const domain = ps.domain?.trim() || 'General';
      if (!map.has(domain)) {
        map.set(domain, { problems: new Set(), rows: [] });
      }
      map.get(domain)!.problems.add(ps.id);
    }

    for (const r of rows) {
      const domain = r.problem?.domain?.trim() || 'Unassigned';
      if (!map.has(domain)) {
        map.set(domain, { problems: new Set(), rows: [] });
      }
      map.get(domain)!.rows.push(r);
    }

    return Array.from(map.entries())
      .map(([domain, entry]) => {
        const submittedCount = entry.rows.filter((r) => r.status === 'submitted').length;
        const evaluatedCount = entry.rows.filter(
          (r) => (evaluationsByTeam[r.team.id]?.length ?? 0) > 0,
        ).length;
        return {
          domain,
          problemCount: entry.problems.size,
          teamCount: entry.rows.length,
          submittedCount,
          evaluatedCount,
        };
      })
      .sort((a, b) => b.teamCount - a.teamCount || a.domain.localeCompare(b.domain));
  }, [problems, rows, evaluationsByTeam]);

  const totalSubmitted = rows.filter((r) => r.status === 'submitted').length;
  const totalLate = rows.filter((r) => r.submission?.is_late).length;
  const totalEvaluated = rows.filter((r) => (evaluationsByTeam[r.team.id]?.length ?? 0) > 0).length;

  // Problem statements + teams grouped for the selected domain
  const problemGroupsForSelectedDomain = useMemo<ProblemGroup[]>(() => {
    if (!selectedDomain) return [];

    const q = search.trim().toLowerCase();
    const matchesFilters = (r: SubmissionTeamRow) => {
      const evs = evaluationsByTeam[r.team.id] ?? [];
      if (statusFilter === 'submitted' && r.status !== 'submitted') return false;
      if (statusFilter === 'late' && !r.submission?.is_late) return false;
      if (statusFilter === 'not_submitted' && r.status !== 'not_submitted') return false;
      if (statusFilter === 'evaluated' && evs.length === 0) return false;
      if (statusFilter === 'pending_eval' && evs.length > 0) return false;

      if (!q) return true;
      return (
        r.team.name.toLowerCase().includes(q) ||
        r.team.code.toLowerCase().includes(q) ||
        (r.submission?.project_title ?? '').toLowerCase().includes(q) ||
        (r.problem?.title ?? '').toLowerCase().includes(q) ||
        (r.problem?.code ?? '').toLowerCase().includes(q)
      );
    };

    const domainProblems =
      selectedDomain === 'all'
        ? problems
        : problems.filter((ps) => (ps.domain?.trim() || 'General') === selectedDomain);

    const groups: ProblemGroup[] = domainProblems.map((ps) => ({
      problem: ps,
      rows: rows.filter((r) => r.problem?.id === ps.id && matchesFilters(r)),
    }));

    // Include unassigned teams when viewing 'all' or 'Unassigned'
    const unassignedRows = rows.filter(
      (r) => !r.problem && (selectedDomain === 'all' || selectedDomain === 'Unassigned') && matchesFilters(r),
    );
    if (unassignedRows.length > 0) {
      groups.push({ problem: null, rows: unassignedRows });
    }

    // When filtering/searching, hide empty problem groups unless no filter is active
    if (q || statusFilter !== 'all') {
      return groups.filter((g) => g.rows.length > 0);
    }
    return groups;
  }, [selectedDomain, problems, rows, evaluationsByTeam, statusFilter, search]);

  const totalMatchingTeams = useMemo(
    () => problemGroupsForSelectedDomain.reduce((sum, g) => sum + g.rows.length, 0),
    [problemGroupsForSelectedDomain],
  );

  const selectedRow = useMemo(
    () => rows.find((r) => r.team.id === selectedTeamId) ?? null,
    [rows, selectedTeamId],
  );

  const selectedTeamEvaluations = useMemo(
    () => (selectedRow ? evaluationsByTeam[selectedRow.team.id] ?? [] : []),
    [selectedRow, evaluationsByTeam],
  );

  // Sync scoring inputs whenever selectedTeamId, selectedJudgeId, or criteria changes
  useEffect(() => {
    if (!selectedTeamId || !selectedJudgeId) {
      const defaults: Record<string, number> = {};
      criteria.forEach((c) => {
        defaults[c.id] = 7;
      });
      setScores(defaults);
      setComments('');
      return;
    }

    const existing = evaluationService
      .getEvaluationsForTeam(selectedTeamId)
      .find((ev) => ev.judge_id === selectedJudgeId);

    if (existing) {
      setScores({ ...existing.scores });
      setComments(existing.comments);
    } else {
      const defaults: Record<string, number> = {};
      criteria.forEach((c) => {
        defaults[c.id] = 7;
      });
      setScores(defaults);
      setComments('');
    }
  }, [selectedTeamId, selectedJudgeId, criteria]);

  const maxPossible = criteria.reduce((sum, c) => sum + c.max_score, 0);
  const currentTotal = criteria.reduce((sum, c) => sum + (Number(scores[c.id]) || 0), 0);
  const teamAverage =
    selectedTeamEvaluations.length > 0
      ? (
          selectedTeamEvaluations.reduce((sum, ev) => sum + ev.total_score, 0) /
          selectedTeamEvaluations.length
        ).toFixed(2)
      : null;

  const handleSelectDomain = (domain: string) => {
    if (selectedDomain === domain) {
      setSelectedDomain(null);
      setSelectedTeamId(null);
      return;
    }
    setSelectedDomain(domain);
    setSelectedTeamId(null);
    setStatusFilter('all');
    setSearch('');
  };

  const handleAddJudge = (e: FormEvent) => {
    e.preventDefault();
    if (!newJudgeName.trim()) return;
    const created = evaluationService.addJudge({
      name: newJudgeName.trim(),
      expertise: newJudgeExpertise.trim() || 'General',
    });
    setSelectedJudgeId(created.id);
    setNewJudgeName('');
    setNewJudgeExpertise('');
    setAddingJudge(false);
    toast({
      title: 'Judge added',
      description: `${created.name} is now available for scoring.`,
      type: 'success',
    });
  };

  const handleSaveEvaluation = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRow || !selectedRow.submission) return;
    if (!selectedJudgeId) {
      toast({
        title: 'Select or add a judge',
        description: 'Please add a judge identity before saving scores.',
        type: 'warning',
      });
      return;
    }

    evaluationService.saveEvaluation({
      team_id: selectedRow.team.id,
      judge_id: selectedJudgeId,
      scores,
      comments,
    });

    const judgeName = judges.find((j) => j.id === selectedJudgeId)?.name ?? 'Judge';
    toast({
      title: 'Evaluation saved',
      description: `${judgeName} scored ${selectedRow.team.name} (${currentTotal}/${maxPossible}).`,
      type: 'success',
    });
  };

  // Mobile/tablet drill-down step: 'domains' | 'problems' | 'evaluate'
  const mobileStep = !selectedDomain
    ? 'domains'
    : !selectedTeamId
      ? 'problems'
      : 'evaluate';

  if (submissionsLocked && !isPrimary) {
    return (
      <div className="space-y-6">
        <Dialog
          open={!lockedPopupDismissed}
          onClose={() => setLockedPopupDismissed(true)}
          title="Submissions Locked by Primary Organizer"
          description="Submissions monitoring is currently restricted."
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <p>
                Submissions are locked by <strong>Primary Organizer</strong>. Contact Primary
                Organizer to get access.
              </p>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" onClick={() => setLockedPopupDismissed(true)}>
                OK
              </Button>
            </div>
          </div>
        </Dialog>

        <Card>
          <CardContent className="flex min-h-[55vh] flex-col items-center justify-center p-8 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-rose-500/40 bg-rose-500/15 text-rose-400">
              <Lock className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Submissions Locked by Primary Organizer
            </h2>
            <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Submissions are locked by Primary Organizer. Contact Primary Organizer to get access.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isPrimary && (
        <Card>
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                {submissionsLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Primary Organizer Lock
                  </p>
                  <Badge variant={submissionsLocked ? 'danger' : 'success'}>
                    {submissionsLocked ? 'Enabled (Locked for Others)' : 'Disabled (Open to All)'}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Only Primary Organizer can enable or disable Submissions access for co-organizers.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant={submissionsLocked ? 'outline' : 'danger'}
              onClick={() => {
                const next = !submissionsLocked;
                timerService.setWindowFreeze({ admin_submissions_locked: next });
                toast({
                  title: next ? 'Submissions locked' : 'Submissions unlocked',
                  description: next
                    ? 'Other organizers will see a lock popup and must contact Primary Organizer.'
                    : 'All organizers can now access Submissions monitoring.',
                  type: next ? 'warning' : 'success',
                });
              }}
            >
              {submissionsLocked ? (
                <>
                  <Unlock className="h-3.5 w-3.5" /> Disable Lock
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" /> Enable Lock
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Top Summary + Excel Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="indigo">{totalSubmitted} Submitted</Badge>
          <Badge variant="warning">{rows.length - totalSubmitted} Pending</Badge>
          {totalLate > 0 && <Badge variant="danger">{totalLate} Late</Badge>}
          <Badge variant="success">{totalEvaluated} Evaluated</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedDomain && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedDomain(null);
                setSelectedTeamId(null);
              }}
            >
              <X className="h-3.5 w-3.5" />
              Clear selection
            </Button>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                submissionsService.exportSubmissionsExcel(rows, 'excel');
                toast({
                  title: 'Submissions exported (Excel)',
                  description: `Exported ${rows.length} teams grouped by problem statement with scores.`,
                  type: 'success',
                });
              }}
            >
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                submissionsService.exportSubmissionsExcel(rows, 'pdf');
                toast({
                  title: 'Submissions exported (PDF)',
                  description: `Exported ${rows.length} teams grouped by problem statement with scores.`,
                  type: 'success',
                });
              }}
            >
              <Download className="h-4 w-4" />
              Export PDF
            </Button>
          </div>
        </div>
      </div>

      {/* Domain Cards Grid (always visible on desktop; step 1 on mobile/tablet) */}
      <div className={mobileStep !== 'domains' ? 'hidden lg:block' : 'block'}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* "All Domains" Card */}
          <Card
            role="button"
            tabIndex={0}
            onClick={() => handleSelectDomain('all')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleSelectDomain('all');
              }
            }}
            className={`flex cursor-pointer flex-col justify-between transition ${
              selectedDomain === 'all'
                ? 'border-indigo-500 ring-2 ring-indigo-500/70 dark:border-indigo-400'
                : 'hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="indigo">ALL DOMAINS</Badge>
                <Badge variant="outline">{problems.length} problems</Badge>
              </div>
              <CardTitle className="pt-1 text-base">All Domains</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {rows.length} {rows.length === 1 ? 'team' : 'teams'} · {totalSubmitted} submitted ·{' '}
                {totalEvaluated} evaluated
              </p>
            </CardContent>
          </Card>

          {domainStats.map((stat) => {
            const isSelected = selectedDomain === stat.domain;
            return (
              <Card
                key={stat.domain}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectDomain(stat.domain)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectDomain(stat.domain);
                  }
                }}
                className={`flex cursor-pointer flex-col justify-between transition ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/70 dark:border-indigo-400'
                    : 'hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="indigo">DOMAIN</Badge>
                    <Badge variant="outline">
                      {stat.problemCount} {stat.problemCount === 1 ? 'problem' : 'problems'}
                    </Badge>
                  </div>
                  <CardTitle className="pt-1 text-base">{stat.domain}</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {stat.teamCount} {stat.teamCount === 1 ? 'team' : 'teams'} ·{' '}
                    {stat.submittedCount} submitted · {stat.evaluatedCount} evaluated
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Empty state when no domain card is selected */}
      {!selectedDomain ? (
        <Card>
          <CardContent className="p-8">
            <EmptyState
              icon={<Layers className="h-6 w-6" />}
              title="Select a domain to view its problem statements and team submissions."
              description="Choose any domain card above (or All Domains) to inspect problem statements, team submissions, and evaluate them."
            />
          </CardContent>
        </Card>
      ) : (
        /* Master-Detail Layout below domain cards */
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Problem Statements + Teams & Submissions */}
          <div className={`lg:col-span-5 ${mobileStep !== 'problems' ? 'hidden lg:block' : 'block'}`}>
            <div className="mb-3 lg:hidden">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedDomain(null);
                  setSelectedTeamId(null);
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Domains
              </Button>
            </div>

            <Card className="flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  {selectedDomain === 'all' ? 'All Domains' : selectedDomain} ({totalMatchingTeams}{' '}
                  {totalMatchingTeams === 1 ? 'team' : 'teams'})
                </CardTitle>
                <CardDescription>
                  Problem statements and team submissions in this domain
                </CardDescription>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search problem, team, or project..."
                      className="pl-9"
                    />
                  </div>
                  <Select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as TeamStatusFilter)}
                    className="sm:w-44"
                  >
                    <option value="all">All Statuses</option>
                    <option value="submitted">Submitted</option>
                    <option value="late">Late</option>
                    <option value="not_submitted">Not Submitted</option>
                    <option value="evaluated">Evaluated</option>
                    <option value="pending_eval">Pending Evaluation</option>
                  </Select>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-0">
                {problemGroupsForSelectedDomain.length === 0 ? (
                  <EmptyState
                    icon={<FolderGit2 className="h-5 w-5" />}
                    title="No submissions match filters"
                    description="Try clearing the search query or changing the status filter."
                  />
                ) : (
                  <div className="max-h-[680px] space-y-4 overflow-y-auto pr-1">
                    {problemGroupsForSelectedDomain.map(({ problem, rows: groupRows }) => (
                      <div
                        key={problem?.id ?? 'unassigned'}
                        className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        {/* Problem Statement Header */}
                        <div className="mb-2.5 flex items-start justify-between gap-2 border-b border-slate-200/80 pb-2 dark:border-slate-800">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Badge variant="indigo">{problem?.code ?? 'UNASSIGNED'}</Badge>
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {groupRows.length} {groupRows.length === 1 ? 'team' : 'teams'}
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                              {problem?.title ?? 'No Problem Statement Selected'}
                            </p>
                          </div>
                        </div>

                        {/* Teams under this Problem Statement */}
                        {groupRows.length === 0 ? (
                          <p className="py-2 text-xs text-slate-400">
                            No teams selected this problem statement yet.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {groupRows.map((row) => {
                              const evs = evaluationsByTeam[row.team.id] ?? [];
                              const avg =
                                evs.length > 0
                                  ? (
                                      evs.reduce((sum, ev) => sum + ev.total_score, 0) / evs.length
                                    ).toFixed(1)
                                  : null;
                              const isSelected = selectedTeamId === row.team.id;

                              return (
                                <button
                                  key={row.team.id}
                                  type="button"
                                  onClick={() => setSelectedTeamId(row.team.id)}
                                  className={`w-full rounded-xl border bg-white p-3 text-left transition cursor-pointer dark:bg-slate-900/70 ${
                                    isSelected
                                      ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:border-indigo-400 dark:bg-indigo-500/15'
                                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:bg-slate-800/40'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                        {row.team.name}
                                      </p>
                                      <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                                        {row.submission
                                          ? row.submission.project_title
                                          : 'No submission yet'}
                                      </p>
                                      <p className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                        <span>{row.team.code}</span>
                                        <span>·</span>
                                        <span className="inline-flex items-center gap-1">
                                          <Users className="h-3 w-3" />
                                          {row.team.member_count} members
                                        </span>
                                      </p>
                                    </div>

                                    <div className="flex shrink-0 flex-col items-end gap-1">
                                      {row.submission ? (
                                        row.submission.is_late ? (
                                          <Badge variant="danger">
                                            <AlertCircle className="h-3 w-3" />
                                            Late
                                          </Badge>
                                        ) : (
                                          <Badge variant="success">Submitted</Badge>
                                        )
                                      ) : (
                                        <Badge variant="warning">Not submitted</Badge>
                                      )}

                                      {avg !== null ? (
                                        <Badge variant="indigo">
                                          <CheckCircle2 className="h-3 w-3" />
                                          {avg}/{maxPossible}
                                        </Badge>
                                      ) : (
                                        <Badge variant="outline">Pending eval</Badge>
                                      )}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Evaluation Panel */}
          <div className={`lg:col-span-7 ${mobileStep !== 'evaluate' ? 'hidden lg:block' : 'block'}`}>
            <div className="mb-3 lg:hidden">
              <Button variant="outline" size="sm" onClick={() => setSelectedTeamId(null)}>
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Problem Statements
              </Button>
            </div>

            {!selectedRow ? (
              <Card>
                <CardContent className="p-10">
                  <EmptyState
                    icon={<ClipboardCheck className="h-6 w-6" />}
                    title="Select a team to view its submission and evaluate it."
                    description="Pick a team under any problem statement on the left to preview their repository, screenshot, demo video, and score their work."
                  />
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* Submission Preview Card */}
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <CardTitle>{selectedRow.team.name}</CardTitle>
                        <CardDescription>
                          {selectedRow.problem
                            ? `${selectedRow.problem.code}: ${selectedRow.problem.title}`
                            : 'No problem statement selected'}
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        {selectedRow.submission ? (
                          selectedRow.submission.is_late ? (
                            <Badge variant="danger">
                              <AlertCircle className="h-3 w-3" />
                              Late Submission
                            </Badge>
                          ) : (
                            <Badge variant="success">On Time</Badge>
                          )
                        ) : (
                          <Badge variant="warning">Not submitted</Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {selectedRow.submission ? (
                      <>
                        {selectedRow.submission.screenshot_url ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLightbox({
                                title: selectedRow.submission!.project_title,
                                url: selectedRow.submission!.screenshot_url,
                                team: selectedRow.team.name,
                              })
                            }
                            className="group relative block w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer"
                            title="Click to open full screenshot"
                          >
                            <img
                              src={selectedRow.submission.screenshot_url}
                              alt={selectedRow.submission.project_title}
                              className="h-60 w-full object-cover transition group-hover:scale-[1.02]"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-slate-950/40 opacity-0 transition group-hover:opacity-100">
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/70 px-3 py-1.5 text-xs font-medium text-white">
                                <ImageIcon className="h-4 w-4" />
                                Open Lightbox
                              </span>
                            </span>
                          </button>
                        ) : null}

                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                              {selectedRow.submission.project_title}
                            </h4>
                            {selectedRow.submission.tagline && (
                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                {selectedRow.submission.tagline}
                              </p>
                            )}
                          </div>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Submitted {formatDateTime(selectedRow.submission.submitted_at)}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2.5">
                          <a
                            href={selectedRow.submission.github_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <GitBranch className="h-4 w-4" />
                            GitHub Repo
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          {selectedRow.submission.video_url && (
                            <a
                              href={selectedRow.submission.video_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Video className="h-4 w-4 text-cyan-500" />
                              Drive Video
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </>
                    ) : (
                      <EmptyState
                        icon={<ClipboardCheck className="h-5 w-5" />}
                        title="No submission yet"
                        description="This team has not submitted their project links yet. Scoring is disabled until a submission is received."
                      />
                    )}
                  </CardContent>
                </Card>

                {/* Scoring Form & Multi-Judge Summary */}
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <CardTitle>Evaluation & Scoring</CardTitle>
                        <CardDescription>
                          Rate each criterion from 0 to 10 across one or more judges
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 dark:border-slate-800 dark:bg-slate-950">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">
                            Avg Score
                          </p>
                          <p className="font-display text-base font-bold text-indigo-600 dark:text-indigo-400">
                            {teamAverage ?? '—'} / {maxPossible}
                          </p>
                        </div>
                        <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" />
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">
                            Current Total
                          </p>
                          <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                            {currentTotal} / {maxPossible}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-5">
                    {/* Judge Selector + Quick Add */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Judge Identity
                        </label>
                        <button
                          type="button"
                          onClick={() => setAddingJudge((v) => !v)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          {addingJudge ? 'Cancel' : 'Add Judge'}
                        </button>
                      </div>

                      {addingJudge ? (
                        <form
                          onSubmit={handleAddJudge}
                          className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row dark:border-slate-800"
                        >
                          <Input
                            value={newJudgeName}
                            onChange={(e) => setNewJudgeName(e.target.value)}
                            placeholder="Judge name (e.g. Dr. Mehta)"
                            required
                          />
                          <Input
                            value={newJudgeExpertise}
                            onChange={(e) => setNewJudgeExpertise(e.target.value)}
                            placeholder="Expertise (optional)"
                          />
                          <Button type="submit" size="sm" className="shrink-0">
                            Save Judge
                          </Button>
                        </form>
                      ) : (
                        <Select
                          value={selectedJudgeId}
                          onChange={(e) => setSelectedJudgeId(e.target.value)}
                          disabled={!selectedRow.submission || judges.length === 0}
                        >
                          {judges.length === 0 ? (
                            <option value="">No judges added yet — click "+ Add Judge"</option>
                          ) : (
                            judges.map((j) => (
                              <option key={j.id} value={j.id}>
                                {j.name} ({j.expertise})
                              </option>
                            ))
                          )}
                        </Select>
                      )}
                    </div>

                    {/* Scoring Form */}
                    <form onSubmit={handleSaveEvaluation} className="space-y-3">
                      <fieldset
                        disabled={!selectedRow.submission}
                        className="space-y-3 disabled:opacity-50"
                      >
                        {criteria.map((c) => {
                          const val = scores[c.id] ?? 0;
                          return (
                            <div
                              key={c.id}
                              className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {c.name}
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {c.description}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Input
                                    type="number"
                                    min={0}
                                    max={c.max_score}
                                    step={1}
                                    value={val}
                                    onChange={(e) => {
                                      const clamped = Math.max(
                                        0,
                                        Math.min(c.max_score, Number(e.target.value) || 0),
                                      );
                                      setScores((prev) => ({ ...prev, [c.id]: clamped }));
                                    }}
                                    className="h-8 w-16 text-center font-bold tabular-nums"
                                  />
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                                    <Star className="h-3.5 w-3.5 text-indigo-500" />/ {c.max_score}
                                  </span>
                                </div>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={c.max_score}
                                step={1}
                                value={val}
                                onChange={(e) =>
                                  setScores((prev) => ({
                                    ...prev,
                                    [c.id]: Number(e.target.value),
                                  }))
                                }
                                className="mt-2.5 w-full accent-indigo-600 cursor-pointer disabled:cursor-not-allowed"
                              />
                            </div>
                          );
                        })}

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                            Judge Comments
                          </label>
                          <Textarea
                            value={comments}
                            onChange={(e) => setComments(e.target.value)}
                            placeholder="Share strengths, technical feedback, or notes..."
                            rows={3}
                          />
                        </div>

                        <Button
                          type="submit"
                          className="w-full"
                          size="lg"
                          disabled={!selectedRow.submission || !selectedJudgeId}
                        >
                          <Save className="h-4 w-4" />
                          Save Evaluation
                        </Button>
                      </fieldset>
                    </form>

                    {/* Recorded Judge Scores */}
                    <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                      <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Judge Scores ({selectedTeamEvaluations.length})
                      </h5>
                      {selectedTeamEvaluations.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          No judge evaluations recorded yet.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {selectedTeamEvaluations.map((ev) => {
                            const judge = judges.find((j) => j.id === ev.judge_id);
                            return (
                              <div
                                key={ev.id}
                                className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-900 dark:text-white">
                                    {judge?.name ?? ev.judge_id}
                                  </span>
                                  <Badge variant="indigo">
                                    {ev.total_score} / {maxPossible}
                                  </Badge>
                                </div>
                                {ev.comments && (
                                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                                    {ev.comments}
                                  </p>
                                )}
                                <p className="mt-1 text-[10px] text-slate-400">
                                  Updated {formatDateTime(ev.evaluated_at)}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      <Dialog
        open={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        title={lightbox ? `${lightbox.title} — ${lightbox.team}` : ''}
        maxWidthClass="max-w-3xl"
      >
        {lightbox && (
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
            <img src={lightbox.url} alt={lightbox.title} className="w-full object-contain" />
          </div>
        )}
      </Dialog>
    </div>
  );
}
