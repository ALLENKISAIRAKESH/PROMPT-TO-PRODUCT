import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { exportMultiSectionPdf, exportWorkbookToExcel } from './excelExport';
import { getMockDb } from './mockStore';
import { supabaseSync } from './supabaseSync';

type BackupRow = Record<string, unknown>;

async function gatherBackupTables(): Promise<{
  teams: BackupRow[];
  participants: BackupRow[];
  attendance: BackupRow[];
  submissions: BackupRow[];
  problems: BackupRow[];
  certificates: BackupRow[];
}> {
  if (isSupabaseConfigured && supabase) {
    await supabaseSync.hydrateAdminStore(true);
  }

  const db = getMockDb();
  const teamMap = new Map(db.teams.map((t) => [t.id, t]));
  const problemMap = new Map(db.problem_statements.map((p) => [p.id, p]));
  const participantMap = new Map(db.participants.map((p) => [p.id, p]));
  const membershipMap = new Map(db.team_members.map((tm) => [tm.participant_id, tm]));
  const submissionByTeam = new Map(db.submissions.map((s) => [s.team_id, s]));

  const teams: BackupRow[] = db.teams.map((t) => {
    const members = db.team_members.filter((tm) => tm.team_id === t.id);
    const leader = participantMap.get(t.leader_id);
    const ps = t.problem_statement_id ? problemMap.get(t.problem_statement_id) : undefined;
    const sub = submissionByTeam.get(t.id);
    return {
      Team_Name: t.name,
      Team_Code: t.code,
      Leader_Name: leader?.name ?? '-',
      Leader_Email: leader?.email ?? '-',
      Member_Count: members.length,
      PS_Code: ps?.code ?? 'Not Locked',
      PS_Title: ps?.title ?? '-',
      Submission_Status: sub ? 'Submitted' : 'Pending',
      Created_At: t.created_at,
    };
  });

  const participants: BackupRow[] = db.participants
    .filter((p) => (p as { role?: string }).role !== 'admin')
    .map((p) => {
      const tm = membershipMap.get(p.id);
      const team = tm ? teamMap.get(tm.team_id) : undefined;
      const extra = p as { phone?: string; sec?: string; section?: string; gender?: string };
      return {
        Name: p.name,
        Roll_No: p.roll_no,
        Email: p.email,
        Phone: extra.phone ?? '-',
        Branch: p.branch,
        Section: extra.sec ?? extra.section ?? '-',
        Gender: extra.gender ?? '-',
        Role: tm?.role ?? 'unassigned',
        Team_Name: team?.name ?? '-',
        Team_Code: team?.code ?? '-',
      };
    });

  let attendance: BackupRow[] = db.attendance.map((a) => {
    const p = participantMap.get(a.participant_id);
    const tm = p ? membershipMap.get(p.id) : undefined;
    const team = tm ? teamMap.get(tm.team_id) : undefined;
    const extraAtt = a as { session?: string; session_id?: string };
    return {
      Participant: p?.name ?? a.participant_id,
      Roll_No: p?.roll_no ?? '-',
      Team: team?.name ?? '-',
      Session: extraAtt.session ?? extraAtt.session_id ?? 'check-in',
      Marked_At: a.marked_at,
      Marked_By: a.marked_by,
    };
  });

  let certificates: BackupRow[] = [];

  if (isSupabaseConfigured && supabase) {
    const [attRes, sessRes, certRes] = await Promise.all([
      supabase
        .from('ptp_attendance_records')
        .select('participant_id, session_id, state, marked_at, source')
        .order('marked_at', { ascending: false }),
      supabase.from('ptp_attendance_sessions').select('id, label, session_key'),
      supabase
        .from('ptp_certificates')
        .select('public_id, category, status, issued_at, snapshot_json')
        .order('issued_at', { ascending: false }),
    ]);

    if (!attRes.error && attRes.data && attRes.data.length > 0) {
      const sessMap = new Map(
        (sessRes.data ?? []).map((s: { id: string; label?: string; session_key?: string }) => [
          s.id,
          s.label ?? s.session_key ?? s.id,
        ]),
      );
      attendance = attRes.data.map(
        (r: {
          participant_id: string;
          session_id: string;
          state: string;
          marked_at: string;
          source: string;
        }) => {
          const p = participantMap.get(r.participant_id);
          const tm = p ? membershipMap.get(p.id) : undefined;
          const team = tm ? teamMap.get(tm.team_id) : undefined;
          return {
            Participant: p?.name ?? r.participant_id,
            Roll_No: p?.roll_no ?? '-',
            Team: team?.name ?? '-',
            Session: sessMap.get(r.session_id) ?? r.session_id,
            State: r.state,
            Source: r.source,
            Marked_At: r.marked_at,
          };
        },
      );
    }

    if (!certRes.error && certRes.data) {
      certificates = certRes.data.map(
        (c: {
          public_id: string;
          category: string;
          status: string;
          issued_at: string;
          snapshot_json?: { recipientName?: string; rollNo?: string; teamDisplay?: string; teamName?: string };
        }) => ({
          Public_ID: c.public_id,
          Recipient: c.snapshot_json?.recipientName ?? '-',
          Roll_No: c.snapshot_json?.rollNo ?? '-',
          Team: c.snapshot_json?.teamDisplay ?? c.snapshot_json?.teamName ?? '-',
          Category: c.category,
          Status: c.status,
          Issued_At: c.issued_at,
        }),
      );
    }
  }

  const submissions: BackupRow[] = db.submissions.map((s) => {
    const team = teamMap.get(s.team_id);
    const ps = s.problem_statement_id ? problemMap.get(s.problem_statement_id) : undefined;
    return {
      Team: team?.name ?? s.team_id,
      Team_Code: team?.code ?? '-',
      PS_Code: ps?.code ?? '-',
      Project_Title: s.project_title,
      GitHub_URL: s.github_url,
      PPT_Or_Screenshot: s.screenshot_url,
      Live_Or_Video: s.video_url,
      Submitted_At: s.submitted_at,
    };
  });

  const problems: BackupRow[] = db.problem_statements.map((ps) => ({
    Code: ps.code,
    Title: ps.title,
    Domain: ps.domain,
    Max_Teams: ps.max_teams,
    Teams_Assigned: db.teams.filter((t) => t.problem_statement_id === ps.id).length,
    Published: ps.is_published ? 'Yes' : 'No',
  }));

  return { teams, participants, attendance, submissions, problems, certificates };
}

export const emergencyBackupService = {
  async downloadExcel(): Promise<void> {
    const data = await gatherBackupTables();
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    exportWorkbookToExcel(
      [
        { name: 'Teams', rows: data.teams },
        { name: 'Participants', rows: data.participants },
        { name: 'Attendance', rows: data.attendance },
        { name: 'Submissions', rows: data.submissions },
        { name: 'Problem Statements', rows: data.problems },
        { name: 'Certificates', rows: data.certificates },
      ],
      `ptp-emergency-backup-${stamp}.xlsx`,
    );
  },

  async downloadPdf(): Promise<void> {
    const data = await gatherBackupTables();
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    await exportMultiSectionPdf(
      [
        { title: 'Emergency Backup - Teams', rows: data.teams },
        { title: 'Emergency Backup - Participants', rows: data.participants },
        { title: 'Emergency Backup - Attendance', rows: data.attendance },
        { title: 'Emergency Backup - Submissions', rows: data.submissions },
        { title: 'Emergency Backup - Problem Statements', rows: data.problems },
        { title: 'Emergency Backup - Certificates', rows: data.certificates },
      ],
      `ptp-emergency-backup-${stamp}.pdf`,
    );
  },
};
