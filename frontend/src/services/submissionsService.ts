import type { ProblemStatement, Submission, TeamView } from '../types/admin';
import { exportRowsToExcel, exportRowsToPdf } from './excelExport';
import { getMockDb, subscribeMockDb } from './mockStore';
import { buildTeamViews } from './participantsService';

export interface SubmissionTeamRow {
  team: TeamView;
  problem: ProblemStatement | null;
  submission: Submission | null;
  status: 'submitted' | 'not_submitted';
}

export const submissionsService = {
  listAllTeamRows(): SubmissionTeamRow[] {
    const teams = buildTeamViews();
    return teams.map((team) => ({
      team,
      problem: team.problem_statement,
      submission: team.submission,
      status: team.submission ? 'submitted' : 'not_submitted',
    }));
  },

  exportSubmissionsExcel(rows: SubmissionTeamRow[], format: 'excel' | 'pdf' = 'excel'): void {
    const db = getMockDb();
    const psMap = new Map(db.problem_statements.map((ps) => [ps.id, ps]));
    const maxScore = db.settings.evaluation_criteria.reduce((sum, c) => sum + c.max_score, 0);

    const enriched = rows.map((r) => {
      const ps = r.problem ?? (r.submission?.problem_statement_id ? psMap.get(r.submission.problem_statement_id) : null);
      const evs = db.evaluations.filter((ev) => ev.team_id === r.team.id);
      const avgScore =
        evs.length > 0
          ? Number((evs.reduce((acc, ev) => acc + ev.total_score, 0) / evs.length).toFixed(2))
          : null;
      return { r, ps, evs, avgScore };
    });

    // Group by problem statement code, then team name
    enriched.sort((a, b) => {
      const codeA = a.ps?.code ?? 'ZZZ';
      const codeB = b.ps?.code ?? 'ZZZ';
      if (codeA !== codeB) return codeA.localeCompare(codeB);
      return a.r.team.name.localeCompare(b.r.team.name);
    });

    const formatted = enriched.map(({ r, ps, evs, avgScore }) => ({
      'Problem Statement': ps ? `${ps.code} — ${ps.title}` : 'Not selected',
      'Team Name': r.team.name,
      'Team Code': r.team.code,
      Members: r.team.member_count,
      'Project Title': r.submission?.project_title ?? '—',
      Status: r.submission ? (r.submission.is_late ? 'SUBMITTED (LATE)' : 'SUBMITTED') : 'NOT SUBMITTED',
      'GitHub Repo URL': r.submission?.github_url ?? '—',
      'Screenshot URL': r.submission?.screenshot_url ?? '—',
      'Video Link (Google Drive)': r.submission?.video_url ?? '—',
      'Submitted At': r.submission?.submitted_at
        ? new Date(r.submission.submitted_at).toLocaleString()
        : '—',
      'Judges Evaluated': evs.length,
      'Average Score': avgScore !== null ? `${avgScore} / ${maxScore}` : 'Pending',
    }));
    if (format === 'pdf') {
      void exportRowsToPdf(formatted, 'Hackathon Submissions', 'ptp-submissions.pdf');
    } else {
      exportRowsToExcel(formatted, 'Submissions', 'ptp-submissions.xlsx');
    }
  },

  subscribe(listener: () => void): () => void {
    return subscribeMockDb(listener);
  },
};
