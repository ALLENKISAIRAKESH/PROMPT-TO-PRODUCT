import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  IdCard,
  Lock,
  Plus,
  Search,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { QrCodeSvg } from '../../components/QrCodeSvg';
import { ConfirmDialog, Dialog, Drawer } from '../../components/ui/dialog';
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
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { cn, formatDateTime, getInitials } from '../../lib/utils';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { attendanceApi } from '../../features/qr-attendance/attendanceApi';
import {
  downloadAttendanceSignSheetPdf,
  downloadParticipantsListPdf,
} from '../../features/qr-attendance/attendanceSignSheetPdf';
import type { AttendanceRecordRow, AttendanceSession } from '../../features/qr-attendance/types';
import { participantsService, type SpotMemberInput } from '../../services/participantsService';
import { problemsService, type ProblemStatementWithTeams } from '../../services/problemsService';
import { settingsService } from '../../services/settingsService';
import type { ParticipantView, TeamView } from '../../types/admin';

const PAGE_SIZE = 8;

function TeamDetailContent({
  team,
  problems,
  minSize,
  maxSize,
  onSaveTeam,
  onUpdateMember,
  onRemoveMember,
  onDeleteTeam,
}: {
  team: TeamView;
  problems: ProblemStatementWithTeams[];
  minSize: number;
  maxSize: number;
  onSaveTeam: (teamId: string, patch: { name: string; code: string; problem_statement_id: string | null }) => Promise<void>;
  onUpdateMember: (
    participantId: string,
    patch: {
      name: string;
      roll_no: string;
      branch: string;
      section?: string;
      email: string;
      phone: string;
      gender?: 'male' | 'female';
    },
  ) => Promise<void>;
  onRemoveMember: (teamId: string, participantId: string) => Promise<void>;
  onDeleteTeam: (teamId: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(team.name);
  const [code, setCode] = useState(team.code);
  const [problemId, setProblemId] = useState<string>(team.problem_statement_id ?? '');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberForm, setMemberForm] = useState<{
    name: string;
    roll_no: string;
    branch: string;
    section: string;
    email: string;
    phone: string;
    gender: 'male' | 'female';
  }>({
    name: '',
    roll_no: '',
    branch: '',
    section: '',
    email: '',
    phone: '',
    gender: 'male',
  });
  const [savingMember, setSavingMember] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<ParticipantView | null>(null);
  const [confirmDeleteTeam, setConfirmDeleteTeam] = useState(false);

  useEffect(() => {
    setName(team.name);
    setCode(team.code);
    setProblemId(team.problem_statement_id ?? '');
    setEditing(false);
  }, [team]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    await onSaveTeam(team.id, {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      problem_statement_id: problemId || null,
    });
    setEditing(false);
  };

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
        <div>
          <div className="flex items-center gap-2">
            <h4 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {team.name}
            </h4>
            <Badge variant="indigo">{team.code}</Badge>
            {!team.is_size_valid && (
              <Badge variant="warning">
                <AlertTriangle className="h-3 w-3" />
                {team.member_count < minSize ? `< ${minSize} members` : `> ${maxSize} members`}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Leader: <strong className="text-slate-700 dark:text-slate-200">{team.leader?.name ?? '—'}</strong> •{' '}
            Problem:{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              {team.problem_statement
                ? `${team.problem_statement.code} — ${team.problem_statement.title}`
                : 'Not selected'}
            </strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing((v) => !v)}>
            <Edit3 className="h-3.5 w-3.5" />
            {editing ? 'Cancel Edit' : 'Edit Team'}
          </Button>
          <Button variant="danger" size="sm" onClick={() => setConfirmDeleteTeam(true)}>
            <Trash2 className="h-3.5 w-3.5" />
            Delete Team
          </Button>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-500/20 dark:bg-indigo-500/5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Team Name
              </label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Team Code
              </label>
              <Input value={code} onChange={(e) => setCode(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Problem Statement
            </label>
            <Select value={problemId} onChange={(e) => setProblemId(e.target.value)}>
              <option value="">Not assigned</option>
              {problems.map((ps) => {
                const used = ps.selected_count ?? 0;
                const isFull = used >= ps.max_teams && team.problem_statement_id !== ps.id;
                return (
                  <option key={ps.id} value={ps.id} disabled={isFull}>
                    {ps.code} — {ps.title} ({used}/{ps.max_teams}{isFull ? ' Full' : ''})
                  </option>
                );
              })}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="submit" size="sm">
              Save Changes
            </Button>
          </div>
        </form>
      )}

      {/* Member list */}
      <div>
        <h5 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
          Team Members ({team.member_count})
        </h5>
        {team.members.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No team members"
            description="All members have been removed from this team."
          />
        ) : (
          <div className="space-y-2.5">
            {team.members.map((member) => {
              const isEditingThisMember = editingMemberId === member.id;
              return (
                <div
                  key={member.id}
                  className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                        {getInitials(member.name)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {member.name}
                          </span>
                          {member.team_role === 'leader' && <Badge variant="indigo">Leader</Badge>}
                          <Badge variant={member.attendance_status === 'present' ? 'success' : 'default'}>
                            {member.attendance_status === 'present' ? 'Present' : 'Absent'}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {member.roll_no} • {member.branch || '—'} • {member.email}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (isEditingThisMember) {
                            setEditingMemberId(null);
                            return;
                          }
                          setEditingMemberId(member.id);
                          setMemberForm({
                            name: member.name ?? '',
                            roll_no: member.roll_no ?? '',
                            branch: member.branch ?? '',
                            section: (member as ParticipantView & { section?: string }).section ?? '',
                            email: member.email ?? '',
                            phone: member.phone ?? '',
                            gender:
                              (member as ParticipantView & { gender?: string }).gender === 'female'
                                ? 'female'
                                : 'male',
                          });
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        {isEditingThisMember ? 'Cancel' : 'Edit'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmRemove(member)}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        Remove
                      </Button>
                    </div>
                  </div>

                  {isEditingThisMember && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setSavingMember(true);
                        try {
                          await onUpdateMember(member.id, memberForm);
                          setEditingMemberId(null);
                        } finally {
                          setSavingMember(false);
                        }
                      }}
                      className="grid gap-2.5 rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-3 sm:grid-cols-3"
                    >
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-400">
                          Full Name *
                        </label>
                        <Input
                          required
                          value={memberForm.name}
                          onChange={(e) =>
                            setMemberForm((prev) => ({ ...prev, name: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-400">
                          Roll No *
                        </label>
                        <Input
                          required
                          value={memberForm.roll_no}
                          onChange={(e) =>
                            setMemberForm((prev) => ({ ...prev, roll_no: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-400">
                          Email *
                        </label>
                        <Input
                          type="email"
                          required
                          value={memberForm.email}
                          onChange={(e) =>
                            setMemberForm((prev) => ({ ...prev, email: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-400">
                          Branch / Dept
                        </label>
                        <Input
                          value={memberForm.branch}
                          onChange={(e) =>
                            setMemberForm((prev) => ({ ...prev, branch: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-400">
                          Section
                        </label>
                        <Input
                          value={memberForm.section}
                          onChange={(e) =>
                            setMemberForm((prev) => ({ ...prev, section: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-400">
                          Phone
                        </label>
                        <Input
                          value={memberForm.phone}
                          onChange={(e) =>
                            setMemberForm((prev) => ({ ...prev, phone: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-400">
                          Gender
                        </label>
                        <Select
                          value={memberForm.gender}
                          onChange={(e) =>
                            setMemberForm((prev) => ({
                              ...prev,
                              gender: e.target.value === 'female' ? 'female' : 'male',
                            }))
                          }
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </Select>
                      </div>
                      <div className="flex items-end justify-end gap-2 sm:col-span-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={savingMember}
                          onClick={() => setEditingMemberId(null)}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={savingMember}>
                          {savingMember ? 'Saving...' : 'Save Member'}
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ID Cards preview with QR */}
      <div>
        <h5 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <IdCard className="h-4 w-4 text-indigo-500" />
          Generated Participant ID Cards & QR Passes
        </h5>
        <div className="grid gap-3 sm:grid-cols-2">
          {team.members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 to-indigo-950 p-3.5 text-white shadow-sm dark:border-slate-700"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
                  Prompt to Product 2026 Pass
                </p>
                <p className="mt-1 truncate text-sm font-bold">{member.name}</p>
                <p className="truncate text-[11px] text-slate-300">{member.roll_no}</p>
                <p className="mt-1.5 inline-block rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200">
                  {team.name} ({team.code})
                </p>
                <p className="mt-1 font-mono text-[10px] text-slate-400">{member.qr_code}</p>
              </div>
              <QrCodeSvg value={member.qr_code} size={74} className="shrink-0" />
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmRemove)}
        onClose={() => setConfirmRemove(null)}
        onConfirm={async () => {
          if (confirmRemove) {
            await onRemoveMember(team.id, confirmRemove.id);
            setConfirmRemove(null);
          }
        }}
        title="Remove Team Member"
        description={`Remove ${confirmRemove?.name} from team ${team.name}? They will become an unassigned participant.`}
        confirmLabel="Remove Member"
      />

      <ConfirmDialog
        open={confirmDeleteTeam}
        onClose={() => setConfirmDeleteTeam(false)}
        onConfirm={async () => {
          await onDeleteTeam(team.id);
          setConfirmDeleteTeam(false);
        }}
        title="Delete Team"
        description={`Delete team "${team.name}" (${team.code})? This will remove the team, its members from the participants list, and any team submission.`}
        confirmLabel="Delete Team"
      />
    </div>
  );
}

export function TeamsPage() {
  const { teamId: routeTeamId } = useParams<{ teamId?: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [tab, setTab] = useState<'participants' | 'leaders' | 'teams'>('participants');
  const [participants, setParticipants] = useState<ParticipantView[]>([]);
  const [leaders, setLeaders] = useState<ParticipantView[]>([]);
  const [teams, setTeams] = useState<TeamView[]>([]);
  const [problems, setProblems] = useState<ProblemStatementWithTeams[]>([]);
  const [limits, setLimits] = useState(() => {
    const s = settingsService.getSettings();
    return { min: s.min_team_size, max: s.max_team_size };
  });

  // Filters & search
  const [search, setSearch] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState<'all' | 'present' | 'absent'>('all');
  const [idCardFilter, setIdCardFilter] = useState<'all' | 'generated' | 'pending'>('all');
  const [teamFlagFilter, setTeamFlagFilter] = useState<'all' | 'flagged' | 'valid' | 'unsubmitted'>('all');
  const [page, setPage] = useState(1);

  const [drawerTeamId, setDrawerTeamId] = useState<string | null>(null);
  const [qrPreviewParticipant, setQrPreviewParticipant] = useState<ParticipantView | null>(null);
  const [deleteParticipantTarget, setDeleteParticipantTarget] = useState<ParticipantView | null>(null);
  const [attSessions, setAttSessions] = useState<AttendanceSession[]>([]);
  const [attRecords, setAttRecords] = useState<AttendanceRecordRow[]>([]);

  const makeBlankSpotMember = (): SpotMemberInput => ({
    name: '',
    roll_no: '',
    email: '',
    branch: 'CSE',
    section: '',
    phone: '',
    gender: 'male',
  });
  const [spotModalOpen, setSpotModalOpen] = useState(false);
  const [spotTeamName, setSpotTeamName] = useState('');
  const [spotLeaderPassword, setSpotLeaderPassword] = useState('');
  const [showSpotPassword, setShowSpotPassword] = useState(false);
  const [spotProblemId, setSpotProblemId] = useState('');
  const [spotIsFormed, setSpotIsFormed] = useState(true);
  const [spotMembers, setSpotMembers] = useState<SpotMemberInput[]>(() => [
    makeBlankSpotMember(),
    makeBlankSpotMember(),
    makeBlankSpotMember(),
    makeBlankSpotMember(),
  ]);
  const [creatingSpotTeam, setCreatingSpotTeam] = useState(false);

  const resetSpotForm = () => {
    setSpotTeamName('');
    setSpotLeaderPassword('');
    setShowSpotPassword(false);
    setSpotProblemId('');
    setSpotIsFormed(true);
    setSpotMembers([
      makeBlankSpotMember(),
      makeBlankSpotMember(),
      makeBlankSpotMember(),
      makeBlankSpotMember(),
    ]);
  };

  const handleCreateSpotTeam = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingSpotTeam(true);
    try {
      const { teamCode } = await participantsService.createSpotTeam({
        teamName: spotTeamName,
        leaderPassword: spotLeaderPassword,
        problemStatementId: spotProblemId || null,
        isFormed: spotIsFormed,
        members: spotMembers,
      });
      toast({
        title: 'Spot Registration Team Created',
        description: `${spotTeamName.trim()} (${teamCode}) added with Team Leader login enabled.`,
        type: 'success',
      });
      setSpotModalOpen(false);
      resetSpotForm();
      await refresh();
    } catch (err) {
      toast({
        title: 'Spot Registration Failed',
        description: err instanceof Error ? err.message : 'Unable to create spot team.',
        type: 'error',
      });
    } finally {
      setCreatingSpotTeam(false);
    }
  };

  const refresh = async () => {
    const [pList, lList, tList, sessionsList, recordsList] = await Promise.all([
      participantsService.listParticipants(),
      participantsService.listTeamLeaders(),
      participantsService.listTeams(),
      isSupabaseConfigured ? attendanceApi.listSessions() : Promise.resolve([]),
      isSupabaseConfigured ? attendanceApi.listRecords() : Promise.resolve([]),
    ]);
    setParticipants(pList);
    setLeaders(lList);
    setTeams(tList);
    setAttSessions(sessionsList);
    setAttRecords(recordsList);
    setProblems(problemsService.list());
    const s = settingsService.getSettings();
    setLimits({ min: s.min_team_size, max: s.max_team_size });
  };

  useEffect(() => {
    void refresh();
    const unsub = participantsService.subscribe(() => {
      void refresh();
    });
    if (!isSupabaseConfigured || !supabase) return unsub;

    const client = supabase;
    const channel = client
      .channel('teams-attendance-phases')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ptp_attendance_records' }, () => {
        void refresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ptp_attendance_sessions' }, () => {
        void refresh();
      })
      .subscribe();

    return () => {
      unsub();
      void client.removeChannel(channel);
    };
  }, []);

  const [checkinSession, phase1Session, phase2Session] = useMemo(() => {
    if (attSessions.length === 0) return [null, null, null] as const;
    const p1 = attSessions.find((s) => /morning|phase\s*1|\bp1\b/i.test(s.name)) ?? null;
    const p2 =
      attSessions.find((s) => s.id !== p1?.id && /afternoon|phase\s*2|\bp2\b/i.test(s.name)) ??
      null;
    const checkin =
      attSessions.find(
        (s) =>
          s.id !== p1?.id &&
          s.id !== p2?.id &&
          /primary|check-?in|entry|staging/i.test(s.name),
      ) ??
      attSessions.find((s) => s.id !== p1?.id && s.id !== p2?.id) ??
      null;
    return [checkin, p1, p2] as const;
  }, [attSessions]);

  const presentBySession = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const r of attRecords) {
      if (r.state !== 'present') continue;
      let set = map.get(r.session_id);
      if (!set) {
        set = new Set<string>();
        map.set(r.session_id, set);
      }
      set.add(r.participant_id);
    }
    return map;
  }, [attRecords]);

  const renderParticipantAttendanceBadge = (
    participantId: string,
    session: AttendanceSession | null,
    fallbackPresent = false,
  ) => {
    const present = session
      ? Boolean(presentBySession.get(session.id)?.has(participantId))
      : fallbackPresent;
    return (
      <Badge
        variant={present ? 'success' : 'default'}
        title={session ? session.name : undefined}
      >
        {present ? 'Present' : 'Pending'}
      </Badge>
    );
  };

  useEffect(() => {
    setPage(1);
  }, [tab, search, attendanceFilter, idCardFilter, teamFlagFilter]);

  const teamParticipants = useMemo(
    () => participants.filter((p) => p.team_id !== null),
    [participants],
  );

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teamParticipants.filter((p) => {
      if (attendanceFilter !== 'all' && p.attendance_status !== attendanceFilter) return false;
      if (idCardFilter !== 'all' && p.id_card_status !== idCardFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.branch ?? '').toLowerCase().includes(q) ||
        p.roll_no.toLowerCase().includes(q) ||
        (p.team_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [teamParticipants, search, attendanceFilter, idCardFilter]);

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((t) => {
      if (teamFlagFilter === 'flagged' && t.is_size_valid) return false;
      if (teamFlagFilter === 'valid' && !t.is_size_valid) return false;
      if (teamFlagFilter === 'unsubmitted' && t.is_formed) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        (t.leader?.name ?? '').toLowerCase().includes(q) ||
        (t.problem_statement?.title ?? '').toLowerCase().includes(q)
      );
    });
  }, [teams, search, teamFlagFilter]);

  const filteredLeaders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leaders.filter((l) => {
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        (l.branch ?? '').toLowerCase().includes(q) ||
        (l.roll_no ?? '').toLowerCase().includes(q) ||
        (l.team_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [leaders, search]);

  const activeListLength =
    tab === 'participants'
      ? filteredParticipants.length
      : tab === 'leaders'
        ? filteredLeaders.length
        : filteredTeams.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const paginatedParticipants = filteredParticipants.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const paginatedLeaders = filteredLeaders.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const paginatedTeams = filteredTeams.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const handleSaveTeam = async (
    teamId: string,
    patch: { name: string; code: string; problem_statement_id: string | null },
  ) => {
    await participantsService.updateTeam(teamId, patch);
    toast({ title: 'Team updated', description: `Saved changes to ${patch.name}.`, type: 'success' });
  };

  const handleRemoveMember = async (teamId: string, participantId: string) => {
    await participantsService.removeTeamMember(teamId, participantId);
    toast({ title: 'Member removed', description: 'Team roster has been updated.', type: 'info' });
  };

  const handleUpdateMember = async (
    participantId: string,
    patch: {
      name: string;
      roll_no: string;
      branch: string;
      section?: string;
      email: string;
      phone: string;
      gender?: 'male' | 'female';
    },
  ) => {
    try {
      await participantsService.updateParticipant(participantId, patch);
      toast({
        title: 'Member updated',
        description: `Saved details for ${patch.name.trim()}.`,
        type: 'success',
      });
      await refresh();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update member details.',
        type: 'error',
      });
      throw err;
    }
  };

  const handleDeleteTeam = async (teamId: string) => {
    try {
      await participantsService.deleteTeam(teamId);
      if (routeTeamId === teamId) {
        navigate('/admin/teams');
      } else {
        setDrawerTeamId(null);
      }
      toast({ title: 'Team deleted', description: 'The team has been removed.', type: 'success' });
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not delete team.',
        type: 'error',
      });
    }
  };

  // Dedicated detail page view when navigated to /admin/teams/:teamId
  if (routeTeamId) {
    const routeTeam = teams.find((t) => t.id === routeTeamId);
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => navigate('/admin/teams')}>
          <ArrowLeft className="h-4 w-4" />
          Back to Teams
        </Button>
        {routeTeam ? (
          <Card>
            <CardContent className="p-6">
              <TeamDetailContent
                team={routeTeam}
                problems={problems}
                minSize={limits.min}
                maxSize={limits.max}
                onSaveTeam={handleSaveTeam}
                onUpdateMember={handleUpdateMember}
                onRemoveMember={handleRemoveMember}
                onDeleteTeam={handleDeleteTeam}
              />
            </CardContent>
          </Card>
        ) : (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="Team not found"
            description="The requested team does not exist or may have been removed."
          />
        )}
      </div>
    );
  }

  const drawerTeam = drawerTeamId ? teams.find((t) => t.id === drawerTeamId) ?? null : null;
  const flaggedCount = teams.filter((t) => !t.is_size_valid).length;
  const unsubmittedCount = teams.filter((t) => !t.is_formed).length;

  return (
    <div className="space-y-6">
      {/* Tabs + Export bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('participants')}
            className={cn(
              'rounded-lg px-4 py-1.5 text-sm font-medium transition cursor-pointer',
              tab === 'participants'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
            )}
          >
            Participants ({teamParticipants.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('leaders')}
            className={cn(
              'rounded-lg px-4 py-1.5 text-sm font-medium transition cursor-pointer',
              tab === 'leaders'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
            )}
          >
            Team Leaders ({leaders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('teams')}
            className={cn(
              'flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium transition cursor-pointer',
              tab === 'teams'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
            )}
          >
            Teams ({teams.length})
            {flaggedCount > 0 && (
              <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-500">
                {flaggedCount} flagged
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => {
              resetSpotForm();
              setSpotModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Spot Registration Team
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              if (tab === 'participants') {
                participantsService.exportParticipantsExcel(filteredParticipants, 'excel');
                toast({
                  title: 'Exported Participants (Excel)',
                  description: `Downloaded ${filteredParticipants.length} rows as Excel.`,
                  type: 'success',
                });
              } else if (tab === 'leaders') {
                participantsService.exportLeadersExcel(filteredLeaders, 'excel');
                toast({
                  title: 'Exported Team Leaders (Excel)',
                  description: `Downloaded ${filteredLeaders.length} rows as Excel.`,
                  type: 'success',
                });
              } else {
                participantsService.exportTeamsExcel(filteredTeams, 'excel');
                toast({
                  title: 'Exported Teams (Excel)',
                  description: `Downloaded ${filteredTeams.length} teams as Excel.`,
                  type: 'success',
                });
              }
            }}
          >
            <Download className="h-4 w-4" />
            Export Excel
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              if (tab === 'participants') {
                participantsService.exportParticipantsExcel(filteredParticipants, 'pdf');
                toast({
                  title: 'Exported Participants (PDF)',
                  description: `Downloaded ${filteredParticipants.length} rows as PDF.`,
                  type: 'success',
                });
              } else if (tab === 'leaders') {
                participantsService.exportLeadersExcel(filteredLeaders, 'pdf');
                toast({
                  title: 'Exported Team Leaders (PDF)',
                  description: `Downloaded ${filteredLeaders.length} rows as PDF.`,
                  type: 'success',
                });
              } else {
                participantsService.exportTeamsExcel(filteredTeams, 'pdf');
                toast({
                  title: 'Exported Teams (PDF)',
                  description: `Downloaded ${filteredTeams.length} teams as PDF.`,
                  type: 'success',
                });
              }
            }}
          >
            <Download className="h-4 w-4" />
            Export PDF
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                const { rowCount, teamCount } = await downloadParticipantsListPdf();
                toast({
                  title: 'Participants List Downloaded',
                  description: `Generated PDF for ${rowCount} participants across ${teamCount} complete teams.`,
                  type: 'success',
                });
              } catch (err) {
                toast({
                  title: 'Participants List Export Failed',
                  description: err instanceof Error ? err.message : 'Unable to generate PDF.',
                  type: 'error',
                });
              }
            }}
          >
            <Download className="h-4 w-4" />
            Participants List (PDF)
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                const { rowCount, teamCount } = await downloadAttendanceSignSheetPdf();
                toast({
                  title: 'Attendance Sign Sheet Downloaded',
                  description: `Generated PDF for ${rowCount} participants across ${teamCount} complete teams.`,
                  type: 'success',
                });
              } catch (err) {
                toast({
                  title: 'Sign Sheet Export Failed',
                  description: err instanceof Error ? err.message : 'Unable to generate PDF.',
                  type: 'error',
                });
              }
            }}
          >
            <Download className="h-4 w-4" />
            Sign Sheet (PDF)
          </Button>
        </div>
      </div>

      {/* Filters card */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'participants'
                  ? 'Search by name, email, branch, roll no, or team...'
                  : tab === 'leaders'
                    ? 'Search team leaders by name, email, roll no, branch, or team...'
                    : 'Search by team name, code, leader, or problem...'
              }
              className="pl-9"
            />
          </div>

          {tab === 'participants' ? (
            <div className="flex flex-wrap gap-2">
              <Select
                value={attendanceFilter}
                onChange={(e) => setAttendanceFilter(e.target.value as typeof attendanceFilter)}
                className="w-40"
              >
                <option value="all">All Attendance</option>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
              </Select>
              <Select
                value={idCardFilter}
                onChange={(e) => setIdCardFilter(e.target.value as typeof idCardFilter)}
                className="w-40"
              >
                <option value="all">All ID Cards</option>
                <option value="generated">Generated</option>
                <option value="pending">Pending</option>
              </Select>
            </div>
          ) : tab === 'teams' ? (
            <Select
              value={teamFlagFilter}
              onChange={(e) => setTeamFlagFilter(e.target.value as typeof teamFlagFilter)}
              className="w-48"
            >
              <option value="all">All Teams</option>
              <option value="unsubmitted">Not Submitted ({unsubmittedCount})</option>
              <option value="flagged">Flagged (&lt; {limits.min} or &gt; {limits.max})</option>
              <option value="valid">Valid ({limits.min}–{limits.max} members)</option>
            </Select>
          ) : null}
        </CardContent>
      </Card>

      {/* Tables */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>
            {tab === 'participants'
              ? 'Registered Participants'
              : tab === 'leaders'
                ? 'Registered Team Leaders'
                : 'Hackathon Teams'}
          </CardTitle>
          <CardDescription>
            {tab === 'participants'
              ? 'Click QR icon to preview ID pass or manage team membership.'
              : tab === 'leaders'
                ? 'All registered team leaders (including leaders who have not submitted a team yet). Use Remove to delete a leader account.'
                : `Teams outside ${limits.min}–${limits.max} members are highlighted for organizer review.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {tab === 'participants' ? (
            paginatedParticipants.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No matching participants"
                  description="Try clearing your search or adjusting the attendance/ID filters."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-y border-slate-200 bg-slate-50/70 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Participant</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Roll No</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Team</th>
                      <th className="px-4 py-3">Check-in</th>
                      <th className="px-4 py-3">P1 Attendance</th>
                      <th className="px-4 py-3">P2 Attendance</th>
                      <th className="px-4 py-3">ID Card</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedParticipants.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900 dark:text-white">{p.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{p.email}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-800 dark:text-slate-200">
                          {p.branch || '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-slate-600 dark:text-slate-300">
                          {p.roll_no}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                          {p.phone}
                        </td>
                        <td className="px-4 py-3">
                          {p.team_name ? (
                            <button
                              type="button"
                              onClick={() => setDrawerTeamId(p.team_id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 cursor-pointer"
                            >
                              {p.team_name}
                              <span className="opacity-70">({p.team_code})</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {renderParticipantAttendanceBadge(
                            p.id,
                            checkinSession,
                            p.attendance_status === 'present',
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {renderParticipantAttendanceBadge(p.id, phase1Session)}
                        </td>
                        <td className="px-4 py-3">
                          {renderParticipantAttendanceBadge(p.id, phase2Session)}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setQrPreviewParticipant(p)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                          >
                            <Badge variant={p.id_card_status === 'generated' ? 'indigo' : 'warning'}>
                              {p.id_card_status}
                            </Badge>
                            <IdCard className="h-3.5 w-3.5" />
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setDeleteParticipantTarget(p)}
                            title={`Delete ${p.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : tab === 'leaders' ? (
            paginatedLeaders.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No team leaders found"
                  description="Registered team leaders will appear here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-y border-slate-200 bg-slate-50/70 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Team Leader</th>
                      <th className="px-4 py-3">Roll No</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Team</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedLeaders.map((leader) => (
                      <tr key={leader.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-xs font-bold text-indigo-400">
                              {getInitials(leader.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                {leader.name}
                              </p>
                              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                {leader.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {leader.roll_no || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {leader.branch || '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {leader.phone || '—'}
                        </td>
                        <td className="px-4 py-3">
                          {leader.team_name ? (
                            <Badge variant="success">
                              {leader.team_name} ({leader.team_code})
                            </Badge>
                          ) : (
                            <Badge variant="warning">No Team Yet</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setDeleteParticipantTarget(leader)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : paginatedTeams.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No matching teams"
                description="No teams matched your current filter."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-slate-200 bg-slate-50/70 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Team Name</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Leader</th>
                    <th className="px-4 py-3">Members</th>
                    <th className="px-4 py-3">Problem Statement</th>
                    <th className="px-4 py-3">PS Lock</th>
                    <th className="px-4 py-3">Submission</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedTeams.map((team) => (
                    <tr
                      key={team.id}
                      className={cn(
                        'hover:bg-slate-50/70 dark:hover:bg-slate-800/40',
                        !team.is_size_valid && 'bg-amber-50/40 dark:bg-amber-500/5',
                      )}
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{team.name}</span>
                          {!team.is_formed && (
                            <>
                              <Badge variant="warning">Not Submitted</Badge>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await participantsService.updateTeam(team.id, { is_formed: true });
                                    toast({
                                      title: 'Team marked complete',
                                      description: `${team.name} is now included in the Attendance Sign Sheet.`,
                                      type: 'success',
                                    });
                                    await refresh();
                                  } catch (err) {
                                    toast({
                                      title: 'Update failed',
                                      description: err instanceof Error ? err.message : 'Unable to mark complete.',
                                      type: 'error',
                                    });
                                  }
                                }}
                                className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
                              >
                                Mark Complete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {team.code}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {team.leader?.name ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold tabular-nums">{team.member_count}</span>
                          {!team.is_size_valid ? (
                            <Badge variant="warning">
                              <AlertTriangle className="h-3 w-3" />
                              {team.member_count < limits.min ? `< ${limits.min}` : `> ${limits.max}`}
                            </Badge>
                          ) : (
                            <Badge variant="success">Valid</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <Select
                          aria-label={`Change problem statement for ${team.name}`}
                          className="h-8 min-w-[200px] max-w-[260px] text-xs"
                          value={team.problem_statement_id ?? ''}
                          onChange={async (e) => {
                            const nextPsId = e.target.value || null;
                            try {
                              await handleSaveTeam(team.id, {
                                name: team.name,
                                code: team.code,
                                problem_statement_id: nextPsId,
                              });
                            } catch (err) {
                              toast({
                                title: 'Failed to update Problem Statement',
                                description:
                                  err instanceof Error ? err.message : 'Unable to change PS.',
                                type: 'error',
                              });
                            }
                          }}
                        >
                          <option value="">Not selected</option>
                          {problems.map((ps) => {
                            const used = ps.selected_count ?? 0;
                            const isFull = used >= ps.max_teams && team.problem_statement_id !== ps.id;
                            return (
                              <option key={ps.id} value={ps.id} disabled={isFull}>
                                {ps.code}: {ps.title} ({used}/{ps.max_teams}{isFull ? ' Full' : ''})
                              </option>
                            );
                          })}
                        </Select>
                      </td>
                      <td className="px-4 py-3">
                        {team.problem_statement_id ? (
                          <Badge variant="success">
                            <Lock className="h-3 w-3" />
                            Locked
                          </Badge>
                        ) : (
                          <Badge variant="warning">Not Locked</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={team.submission_status === 'submitted' ? 'success' : 'warning'}>
                          {team.submission_status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDrawerTeamId(team.id)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit Team
                          </Button>
                          <Link
                            to={`/admin/teams/${team.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                            title="Open detail page"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {activeListLength > 0 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span>
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, activeListLength)} of {activeListLength}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <span className="px-2 font-medium">
                  Page {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Team Detail Drawer */}
      <Drawer
        open={Boolean(drawerTeam)}
        onClose={() => setDrawerTeamId(null)}
        title={drawerTeam ? `${drawerTeam.name} (${drawerTeam.code})` : 'Team Details'}
        subtitle={
          drawerTeam
            ? `Created ${formatDateTime(drawerTeam.created_at)} • ${drawerTeam.member_count} members`
            : undefined
        }
      >
        {drawerTeam && (
          <TeamDetailContent
            team={drawerTeam}
            problems={problems}
            minSize={limits.min}
            maxSize={limits.max}
            onSaveTeam={handleSaveTeam}
            onUpdateMember={handleUpdateMember}
            onRemoveMember={handleRemoveMember}
            onDeleteTeam={handleDeleteTeam}
          />
        )}
      </Drawer>

      {/* Delete Participant Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteParticipantTarget)}
        onClose={() => setDeleteParticipantTarget(null)}
        onConfirm={async () => {
          if (!deleteParticipantTarget) return;
          const target = deleteParticipantTarget;
          setDeleteParticipantTarget(null);
          try {
            await participantsService.deleteParticipant(target.id);
            toast({
              title: 'Participant deleted',
              description: `${target.name} was removed from the database and admin panel.`,
              type: 'info',
            });
          } catch (err) {
            toast({
              title: 'Delete failed',
              description: err instanceof Error ? err.message : 'Unable to delete participant.',
              type: 'error',
            });
          }
        }}
        title="Delete Participant"
        description={`Permanently delete ${deleteParticipantTarget?.name ?? 'this participant'} from the database, team roster, and authentication?`}
        confirmLabel="Delete Participant"
      />

      {/* Single Participant ID Card QR Preview Dialog */}
      <Dialog
        open={Boolean(qrPreviewParticipant)}
        onClose={() => setQrPreviewParticipant(null)}
        title="Participant ID Card Preview"
        maxWidthClass="max-w-sm"
      >
        {qrPreviewParticipant && (
          <div className="flex flex-col items-center rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 p-6 text-center text-white">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
              Prompt to Product 2026 • Official Pass
            </span>
            <h4 className="mt-2 font-display text-lg font-bold">{qrPreviewParticipant.name}</h4>
            <p className="text-xs text-slate-300">{qrPreviewParticipant.branch || '—'}</p>
            <p className="mt-0.5 font-mono text-xs text-indigo-300">
              {qrPreviewParticipant.roll_no}
            </p>
            <div className="my-4 rounded-2xl bg-white p-2.5">
              <QrCodeSvg value={qrPreviewParticipant.qr_code} size={150} />
            </div>
            <p className="font-mono text-xs text-slate-300">{qrPreviewParticipant.qr_code}</p>
            <p className="mt-1 text-xs text-slate-400">
              Team: {qrPreviewParticipant.team_name ?? 'Unassigned'}
            </p>
          </div>
        )}
      </Dialog>

      {/* Spot Registration Team Creation Dialog */}
      <Dialog
        open={spotModalOpen}
        onClose={() => {
          if (!creatingSpotTeam) setSpotModalOpen(false);
        }}
        title="Spot Registration — Create Team"
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={(e) => void handleCreateSpotTeam(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Team Name *
              </label>
              <Input
                required
                placeholder="e.g. Spot Innovators"
                value={spotTeamName}
                onChange={(e) => setSpotTeamName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Leader Login Password *
              </label>
              <div className="flex gap-1.5">
                <Input
                  required
                  minLength={6}
                  type={showSpotPassword ? 'text' : 'password'}
                  placeholder="Min 6 characters"
                  value={spotLeaderPassword}
                  onChange={(e) => setSpotLeaderPassword(e.target.value)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0 px-2.5"
                  onClick={() => setShowSpotPassword((v) => !v)}
                >
                  {showSpotPassword ? 'Hide' : 'Show'}
                </Button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Problem Statement (Optional)
              </label>
              <Select
                value={spotProblemId}
                onChange={(e) => setSpotProblemId(e.target.value)}
              >
                <option value="">Not selected</option>
                {problems.map((p) => {
                  const used = p.selected_count ?? 0;
                  const isFull = used >= p.max_teams;
                  return (
                    <option key={p.id} value={p.id} disabled={isFull}>
                      {p.code}: {p.title} ({used}/{p.max_teams}{isFull ? ' Full' : ''})
                    </option>
                  );
                })}
              </Select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={spotIsFormed}
              onChange={(e) => setSpotIsFormed(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
            <span>Mark team as Complete / Submitted (includes team in Attendance Sign Sheet PDF)</span>
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Team Members ({spotMembers.length}/{limits.max}) — Member 1 is Team Leader
              </p>
              {spotMembers.length < limits.max && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSpotMembers((prev) => [...prev, makeBlankSpotMember()])}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Member
                </Button>
              )}
            </div>

            <div className="max-h-[45vh] space-y-2.5 overflow-y-auto pr-1">
              {spotMembers.map((member, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                      {idx === 0 ? 'Member 1 (Team Leader)' : `Member ${idx + 1}`}
                    </span>
                    {spotMembers.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSpotMembers((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-xs text-rose-500 hover:text-rose-400 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      required={idx === 0}
                      placeholder="Full Name *"
                      value={member.name}
                      onChange={(e) =>
                        setSpotMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m)),
                        )
                      }
                    />
                    <Input
                      required={idx === 0}
                      placeholder="Roll No * (e.g. 247Y1A0501)"
                      value={member.roll_no}
                      onChange={(e) =>
                        setSpotMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, roll_no: e.target.value } : m)),
                        )
                      }
                    />
                    <Input
                      type="email"
                      required={idx === 0}
                      placeholder={idx === 0 ? 'Leader Login Email *' : 'Email (optional)'}
                      value={member.email}
                      onChange={(e) =>
                        setSpotMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, email: e.target.value } : m)),
                        )
                      }
                    />
                    <Input
                      placeholder="Branch / Dept (e.g. CSE)"
                      value={member.branch}
                      onChange={(e) =>
                        setSpotMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, branch: e.target.value } : m)),
                        )
                      }
                    />
                    <Input
                      placeholder="Phone"
                      value={member.phone}
                      onChange={(e) =>
                        setSpotMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, phone: e.target.value } : m)),
                        )
                      }
                    />
                    <Select
                      value={member.gender}
                      onChange={(e) =>
                        setSpotMembers((prev) =>
                          prev.map((m, i) =>
                            i === idx
                              ? { ...m, gender: e.target.value === 'female' ? 'female' : 'male' }
                              : m,
                          ),
                        )
                      }
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </Select>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              disabled={creatingSpotTeam}
              onClick={() => setSpotModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={creatingSpotTeam}>
              {creatingSpotTeam ? 'Creating Team...' : 'Create Spot Team'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
