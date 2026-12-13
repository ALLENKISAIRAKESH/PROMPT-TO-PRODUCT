import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { exportMultiSectionPdf, exportWorkbookToExcel } from './excelExport';

type BackupRow = Record<string, unknown>;

async function fetchDirectFromSupabase(): Promise<{
  teams: BackupRow[];
  participants: BackupRow[];
  teamMembers: BackupRow[];
  attendance: BackupRow[];
  submissions: BackupRow[];
  problems: BackupRow[];
  certificates: BackupRow[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured. Connect Supabase in .env to export live database backup.');
  }

  const [
    teamsRes,
    participantsRes,
    teamMembersRes,
    problemsRes,
    submissionsRes,
    attRecordsRes,
    attSessionsRes,
    certsRes,
  ] = await Promise.all([
    supabase.from('teams').select('*').order('created_at', { ascending: false }),
    supabase.from('participants').select('*').order('created_at', { ascending: false }),
    supabase.from('team_members').select('*').order('joined_at', { ascending: true }),
    supabase.from('problem_statements').select('*').order('code', { ascending: true }),
    supabase.from('submissions').select('*').order('submitted_at', { ascending: false }),
    supabase.from('ptp_attendance_records').select('*').order('marked_at', { ascending: false }),
    supabase.from('ptp_attendance_sessions').select('*').order('starts_at', { ascending: true }),
    supabase.from('ptp_certificates').select('*').order('issued_at', { ascending: false }),
  ]);

  if (teamsRes.error) throw new Error(`Failed to fetch teams: ${teamsRes.error.message}`);
  if (participantsRes.error) throw new Error(`Failed to fetch participants: ${participantsRes.error.message}`);
  if (teamMembersRes.error) throw new Error(`Failed to fetch team_members: ${teamMembersRes.error.message}`);
  if (problemsRes.error) throw new Error(`Failed to fetch problem_statements: ${problemsRes.error.message}`);
  if (submissionsRes.error) throw new Error(`Failed to fetch submissions: ${submissionsRes.error.message}`);

  const rawTeams = (teamsRes.data ?? []) as Record<string, unknown>[];
  const rawParticipants = (participantsRes.data ?? []) as Record<string, unknown>[];
  const rawTeamMembers = (teamMembersRes.data ?? []) as Record<string, unknown>[];
  const rawProblems = (problemsRes.data ?? []) as Record<string, unknown>[];
  const rawSubmissions = (submissionsRes.data ?? []) as Record<string, unknown>[];
  const rawAttRecords = (!attRecordsRes.error ? attRecordsRes.data ?? [] : []) as Record<string, unknown>[];
  const rawAttSessions = (!attSessionsRes.error ? attSessionsRes.data ?? [] : []) as Record<string, unknown>[];
  const rawCerts = (!certsRes.error ? certsRes.data ?? [] : []) as Record<string, unknown>[];

  const participantById = new Map(rawParticipants.map((p) => [String(p.id), p]));
  const teamById = new Map(rawTeams.map((t) => [String(t.id), t]));
  const problemById = new Map(rawProblems.map((p) => [String(p.id), p]));
  const sessionById = new Map(rawAttSessions.map((s) => [String(s.id), s]));
  const membershipByParticipant = new Map(
    rawTeamMembers.map((tm) => [String(tm.participant_id), tm]),
  );
  const submissionByTeam = new Map(rawSubmissions.map((s) => [String(s.team_id), s]));

  const teams: BackupRow[] = rawTeams.map((t) => {
    const id = String(t.id);
    const leader = participantById.get(String(t.leader_id ?? ''));
    const ps = t.problem_statement_id ? problemById.get(String(t.problem_statement_id)) : undefined;
    const sub = submissionByTeam.get(id);
    const memberCount = rawTeamMembers.filter((tm) => String(tm.team_id) === id).length;
    return {
      ID: id,
      Team_Name: t.name ?? '-',
      Team_Code: t.code ?? '-',
      Leader_Name: leader?.name ?? '-',
      Leader_Email: leader?.email ?? '-',
      Member_Count: memberCount,
      PS_Code: ps?.code ?? 'Not Locked',
      PS_Title: ps?.title ?? '-',
      Submission_Status: sub ? 'Submitted' : 'Pending',
      Created_At: t.created_at ?? '-',
    };
  });

  const participants: BackupRow[] = rawParticipants.map((p) => {
    const id = String(p.id);
    const tm = membershipByParticipant.get(id);
    const team = tm ? teamById.get(String(tm.team_id)) : undefined;
    return {
      ID: id,
      Name: p.name ?? '-',
      Roll_No: p.roll_no ?? '-',
      Email: p.email ?? '-',
      Phone: p.phone ?? '-',
      Branch: p.branch ?? '-',
      Section: p.sec ?? p.section ?? '-',
      Gender: p.gender ?? '-',
      Account_Role: p.role ?? 'participant',
      Team_Role: tm?.role ?? 'unassigned',
      Team_Name: team?.name ?? '-',
      Team_Code: team?.code ?? '-',
      Created_At: p.created_at ?? '-',
    };
  });

  const teamMembers: BackupRow[] = rawTeamMembers.map((tm) => {
    const p = participantById.get(String(tm.participant_id));
    const team = teamById.get(String(tm.team_id));
    return {
      Team_Name: team?.name ?? tm.team_id,
      Team_Code: team?.code ?? '-',
      Participant_Name: p?.name ?? tm.participant_id,
      Roll_No: p?.roll_no ?? '-',
      Email: p?.email ?? '-',
      Role: tm.role ?? '-',
      Joined_At: tm.joined_at ?? '-',
    };
  });

  const attendance: BackupRow[] = rawAttRecords.map((r) => {
    const p = participantById.get(String(r.participant_id));
    const tm = p ? membershipByParticipant.get(String(p.id)) : undefined;
    const team = tm ? teamById.get(String(tm.team_id)) : undefined;
    const sess = sessionById.get(String(r.session_id));
    return {
      Participant: p?.name ?? r.participant_id,
      Roll_No: p?.roll_no ?? '-',
      Team: team?.name ?? '-',
      Session: sess?.label ?? sess?.session_key ?? r.session_id,
      State: r.state ?? '-',
      Source: r.source ?? '-',
      Marked_At: r.marked_at ?? '-',
    };
  });

  const submissions: BackupRow[] = rawSubmissions.map((s) => {
    const team = teamById.get(String(s.team_id));
    const ps = s.problem_statement_id ? problemById.get(String(s.problem_statement_id)) : undefined;
    return {
      ID: s.id ?? '-',
      Team: team?.name ?? s.team_id,
      Team_Code: team?.code ?? '-',
      PS_Code: ps?.code ?? '-',
      Project_Title: s.project_title ?? '-',
      GitHub_URL: s.github_url ?? '-',
      PPT_Or_Screenshot: s.screenshot_url ?? '-',
      Live_Or_Video: s.video_url ?? '-',
      Submitted_At: s.submitted_at ?? '-',
    };
  });

  const problems: BackupRow[] = rawProblems.map((ps) => {
    const id = String(ps.id);
    return {
      ID: id,
      Code: ps.code ?? '-',
      Title: ps.title ?? '-',
      Domain: ps.domain ?? '-',
      Max_Teams: ps.max_teams ?? 0,
      Teams_Assigned: rawTeams.filter((t) => String(t.problem_statement_id ?? '') === id).length,
      Published: ps.is_published ? 'Yes' : 'No',
    };
  });

  const certificates: BackupRow[] = rawCerts.map((c) => {
    const snap = (c.snapshot_json ?? {}) as Record<string, unknown>;
    return {
      Public_ID: c.public_id ?? '-',
      Recipient: snap.recipientName ?? '-',
      Roll_No: snap.rollNo ?? '-',
      Team: snap.teamDisplay ?? snap.teamName ?? '-',
      Category: c.category ?? '-',
      Status: c.status ?? '-',
      Issued_At: c.issued_at ?? '-',
    };
  });

  return { teams, participants, teamMembers, attendance, submissions, problems, certificates };
}

export const emergencyBackupService = {
  async downloadExcel(): Promise<void> {
    const data = await fetchDirectFromSupabase();
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    exportWorkbookToExcel(
      [
        { name: 'Teams', rows: data.teams },
        { name: 'Participants', rows: data.participants },
        { name: 'Team Members', rows: data.teamMembers },
        { name: 'Attendance', rows: data.attendance },
        { name: 'Submissions', rows: data.submissions },
        { name: 'Problem Statements', rows: data.problems },
        { name: 'Certificates', rows: data.certificates },
      ],
      `ptp-supabase-backup-${stamp}.xlsx`,
    );
  },

  async downloadPdf(): Promise<void> {
    const data = await fetchDirectFromSupabase();
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    await exportMultiSectionPdf(
      [
        { title: 'Supabase Backup - Teams', rows: data.teams },
        { title: 'Supabase Backup - Participants', rows: data.participants },
        { title: 'Supabase Backup - Team Members', rows: data.teamMembers },
        { title: 'Supabase Backup - Attendance', rows: data.attendance },
        { title: 'Supabase Backup - Submissions', rows: data.submissions },
        { title: 'Supabase Backup - Problem Statements', rows: data.problems },
        { title: 'Supabase Backup - Certificates', rows: data.certificates },
      ],
      `ptp-supabase-backup-${stamp}.pdf`,
    );
  },
};
