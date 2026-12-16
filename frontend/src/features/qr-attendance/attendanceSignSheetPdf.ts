import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getMockDb } from '../../services/mockStore';
import type { AttendanceRecordRow } from './types';

export interface SignSheetRow {
  sno: number;
  rollNo: string;
  name: string;
  dept: string;
  teamName: string;
}

interface RawTeam {
  id: string;
  name: string;
  code: string;
  leader_id: string | null;
  is_formed: boolean;
  created_at?: string;
}

interface RawTeamMember {
  team_id: string;
  participant_id: string;
  role: string;
  joined_at?: string;
}

interface RawParticipant {
  id: string;
  name: string;
  roll_no: string;
  branch: string;
  section?: string | null;
}

interface PdfTableColumn {
  header: string;
  ratio: number;
  align?: 'center' | 'left';
  maxChars: number;
}

function formatDept(branch?: string | null, section?: string | null): string {
  if (!branch) return '-';
  return section ? `${branch} (${section})` : branch;
}

/**
 * Fetches participants ONLY from complete/submitted teams (`is_formed = true`).
 * Unsubmitted teams and solo/unassigned registrations are excluded.
 */
export async function fetchCompleteTeamSignSheetRows(): Promise<{
  rows: SignSheetRow[];
  teamCount: number;
}> {
  if (isSupabaseConfigured && supabase) {
    const { data: teamsData, error: teamsError } = await supabase
      .from('teams')
      .select('id, name, code, leader_id, is_formed, created_at')
      .eq('is_formed', true)
      .order('created_at', { ascending: true });

    if (teamsError) {
      throw new Error(`Failed to fetch formed teams: ${teamsError.message}`);
    }

    const formedTeams = (teamsData ?? []) as RawTeam[];
    if (formedTeams.length === 0) {
      return { rows: [], teamCount: 0 };
    }

    const teamIds = formedTeams.map((t) => t.id);

    const { data: membersData, error: membersError } = await supabase
      .from('team_members')
      .select('team_id, participant_id, role, joined_at')
      .in('team_id', teamIds)
      .order('joined_at', { ascending: true });

    if (membersError) {
      throw new Error(`Failed to fetch team members: ${membersError.message}`);
    }

    const members = (membersData ?? []) as RawTeamMember[];
    const participantIds = Array.from(new Set(members.map((m) => m.participant_id)));

    if (participantIds.length === 0) {
      return { rows: [], teamCount: formedTeams.length };
    }

    const { data: participantsData, error: participantsError } = await supabase
      .from('participants')
      .select('id, name, roll_no, branch, section')
      .in('id', participantIds);

    if (participantsError) {
      throw new Error(`Failed to fetch participants: ${participantsError.message}`);
    }

    const participantMap = new Map<string, RawParticipant>();
    for (const p of (participantsData ?? []) as RawParticipant[]) {
      participantMap.set(p.id, p);
    }

    const rows: SignSheetRow[] = [];
    let sno = 1;

    for (const team of formedTeams) {
      const teamMembers = members
        .filter((m) => m.team_id === team.id)
        .sort((a, b) => {
          const aLead = a.participant_id === team.leader_id || a.role === 'leader' ? 0 : 1;
          const bLead = b.participant_id === team.leader_id || b.role === 'leader' ? 0 : 1;
          return aLead - bLead;
        });

      for (const tm of teamMembers) {
        const p = participantMap.get(tm.participant_id);
        if (!p) continue;
        rows.push({
          sno: sno++,
          rollNo: (p.roll_no || '-').toUpperCase(),
          name: p.name || '-',
          dept: formatDept(p.branch, p.section),
          teamName: team.name,
        });
      }
    }

    return { rows, teamCount: formedTeams.length };
  }

  // Fallback for local mock mode
  const db = getMockDb();
  const participantMap = new Map(db.participants.map((p) => [p.id, p]));
  const formedTeams = db.teams.filter((t) => {
    const teamMembers = db.team_members.filter((tm) => tm.team_id === t.id);
    return teamMembers.length >= db.settings.min_team_size;
  });

  const rows: SignSheetRow[] = [];
  let sno = 1;
  for (const team of formedTeams) {
    const teamMembers = db.team_members.filter((tm) => tm.team_id === team.id);
    for (const tm of teamMembers) {
      const p = participantMap.get(tm.participant_id);
      if (!p) continue;
      rows.push({
        sno: sno++,
        rollNo: (p.roll_no || '-').toUpperCase(),
        name: p.name || '-',
        dept: p.branch || '-',
        teamName: team.name,
      });
    }
  }

  return { rows, teamCount: formedTeams.length };
}

function fitText(text: string, maxChars: number): string {
  const clean = text.replace(/[^\x20-\x7E]/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(0, maxChars - 1))}...`;
}

function triggerPdfDownload(bytes: Uint8Array, fileName: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function renderOfficialTablePdf(options: {
  subtitle: string;
  columns: PdfTableColumn[];
  rows: string[][];
  fileName: string;
}): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let bannerImage: Awaited<ReturnType<typeof pdfDoc.embedPng>> | null = null;
  try {
    const res = await fetch('/logos/mlritm-attendance-banner.png');
    if (res.ok) {
      const imgBytes = await res.arrayBuffer();
      bannerImage = await pdfDoc.embedPng(imgBytes);
    }
  } catch {
    bannerImage = null;
  }

  // A4 Portrait: 595.28 x 841.89 pt
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const marginX = 56;
  const usableWidth = pageWidth - marginX * 2;
  const marginBottom = 48;

  const totalRatio = options.columns.reduce((sum, c) => sum + c.ratio, 0);
  const colWidths = options.columns.map((c) => (c.ratio / totalRatio) * usableWidth);

  const rowHeight = 22;
  const headerRowHeight = 24;
  const dateStr = new Date().toLocaleDateString('en-GB'); // DD/MM/YYYY

  const borderColor = rgb(0.15, 0.15, 0.15);
  const headerFill = rgb(0.95, 0.96, 0.98);
  const textColor = rgb(0.08, 0.08, 0.08);

  const drawPageHeader = (page: ReturnType<typeof pdfDoc.addPage>): number => {
    let y = pageHeight - 28;

    if (bannerImage) {
      const scaled = bannerImage.scaleToFit(usableWidth, 105);
      const imgX = marginX + (usableWidth - scaled.width) / 2;
      page.drawImage(bannerImage, {
        x: imgX,
        y: y - scaled.height,
        width: scaled.width,
        height: scaled.height,
      });
      y -= scaled.height + 14;
    } else {
      y -= 10;
    }

    const centeredLines = [
      { text: 'Prompt to Product: Anybody Can Code', bold: true, size: 12 },
      { text: 'Hackathon', bold: true, size: 11.5 },
      { text: options.subtitle, bold: true, size: 11.5 },
    ];

    for (const line of centeredLines) {
      const activeFont = line.bold ? fontBold : font;
      const w = activeFont.widthOfTextAtSize(line.text, line.size);
      page.drawText(line.text, {
        x: (pageWidth - w) / 2,
        y,
        size: line.size,
        font: activeFont,
        color: textColor,
      });
      y -= 16;
    }

    y -= 4;
    page.drawText(`Date: ${dateStr}`, {
      x: marginX,
      y,
      size: 11,
      font: fontBold,
      color: textColor,
    });

    y -= 14;
    return y;
  };

  const drawTableHeader = (page: ReturnType<typeof pdfDoc.addPage>, topY: number): number => {
    let x = marginX;
    for (let i = 0; i < options.columns.length; i++) {
      const w = colWidths[i];
      page.drawRectangle({
        x,
        y: topY - headerRowHeight,
        width: w,
        height: headerRowHeight,
        color: headerFill,
        borderColor,
        borderWidth: 0.75,
      });
      const label = options.columns[i].header;
      const textW = fontBold.widthOfTextAtSize(label, 10);
      page.drawText(label, {
        x: x + (w - textW) / 2,
        y: topY - headerRowHeight + 7.5,
        size: 10,
        font: fontBold,
        color: textColor,
      });
      x += w;
    }
    return topY - headerRowHeight;
  };

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = drawPageHeader(page);
  y = drawTableHeader(page, y);

  for (const rowValues of options.rows) {
    if (y - rowHeight < marginBottom) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = drawPageHeader(page);
      y = drawTableHeader(page, y);
    }

    let x = marginX;
    for (let i = 0; i < options.columns.length; i++) {
      const col = options.columns[i];
      const w = colWidths[i];
      page.drawRectangle({
        x,
        y: y - rowHeight,
        width: w,
        height: rowHeight,
        borderColor,
        borderWidth: 0.65,
      });

      const raw = rowValues[i] ?? '';
      const cellText = raw ? fitText(raw, col.maxChars) : '';
      if (cellText) {
        const fontSize = 9.5;
        if (col.align === 'center') {
          const tw = font.widthOfTextAtSize(cellText, fontSize);
          page.drawText(cellText, {
            x: x + (w - tw) / 2,
            y: y - rowHeight + 7,
            size: fontSize,
            font,
            color: textColor,
          });
        } else {
          page.drawText(cellText, {
            x: x + 5,
            y: y - rowHeight + 7,
            size: fontSize,
            font,
            color: textColor,
          });
        }
      }
      x += w;
    }

    y -= rowHeight;
  }

  const pdfBytes = await pdfDoc.save();
  triggerPdfDownload(pdfBytes, options.fileName);
}

/**
 * Generates and downloads the printable A4 Portrait Attendance Sign Sheet PDF
 * matching `Prompt to Product_Attendance Sign sheet.docx` (MLRITM banner,
 * centered title block, Date line, and 5-column bordered table:
 * S.No | Roll No | Name | Dept | Signature).
 */
export async function downloadAttendanceSignSheetPdf(
  fileName = 'Prompt-to-Product-Attendance-Sign-Sheet.pdf',
): Promise<{ rowCount: number; teamCount: number }> {
  const { rows, teamCount } = await fetchCompleteTeamSignSheetRows();
  if (rows.length === 0) {
    throw new Error('No complete/submitted teams found to generate the attendance sign sheet.');
  }

  // Exact column proportions from .docx tblGrid: 846, 1843, 2409, 2114, 1804
  const columns: PdfTableColumn[] = [
    { header: 'S.No', ratio: 846, align: 'center', maxChars: 6 },
    { header: 'Roll No', ratio: 1843, align: 'left', maxChars: 16 },
    { header: 'Name', ratio: 2409, align: 'left', maxChars: 22 },
    { header: 'Dept', ratio: 2114, align: 'left', maxChars: 18 },
    { header: 'Signature', ratio: 1804, align: 'left', maxChars: 15 },
  ];

  await renderOfficialTablePdf({
    subtitle: 'Attendance sheet',
    columns,
    rows: rows.map((r) => [String(r.sno), r.rollNo, r.name, r.dept, '']),
    fileName,
  });

  return { rowCount: rows.length, teamCount };
}

/**
 * Generates and downloads the official Participants List PDF using the same
 * MLRITM + IIC banner template with columns:
 * S.No | Team Name | Name | Roll No | Department
 */
export async function downloadParticipantsListPdf(
  fileName = 'Prompt-to-Product-Participants-List.pdf',
): Promise<{ rowCount: number; teamCount: number }> {
  const { rows, teamCount } = await fetchCompleteTeamSignSheetRows();
  if (rows.length === 0) {
    throw new Error('No complete/submitted teams found to generate the participants list.');
  }

  const columns: PdfTableColumn[] = [
    { header: 'S.No', ratio: 703.16, align: 'center', maxChars: 6 },
    { header: 'Team Name', ratio: 1531.82, align: 'left', maxChars: 16 },
    { header: 'Name', ratio: 1531.82, align: 'left', maxChars: 16 },
    { header: 'Roll No', ratio: 2002.25, align: 'left', maxChars: 18 },
    { header: 'Department', ratio: 1757.06, align: 'left', maxChars: 16 },
  ];

  await renderOfficialTablePdf({
    subtitle: 'Participants List',
    columns,
    rows: rows.map((r) => [String(r.sno), r.teamName, r.name, r.rollNo, r.dept]),
    fileName,
  });

  return { rowCount: rows.length, teamCount };
}

/**
 * Generates and downloads an official session attendance PDF matching the
 * Check-in / Morning (P1) / Afternoon (P2) Attendance `.docx` templates
 * (MLRITM banner, centered title block, Date line, and 5-column bordered
 * table: S.No | Team Name | Name | Roll No | Dept).
 */
export async function downloadSessionAttendancePdf(
  records: AttendanceRecordRow[],
  options: {
    subtitle: 'Check-in Attendance' | 'Morning Attendance' | 'Afternoon Attendance';
    fileName: string;
    sessionLabel: string;
  },
): Promise<number> {
  const presentRecords = records.filter((r) => r.state === 'present');
  if (presentRecords.length === 0) {
    throw new Error(`No present ${options.sessionLabel} attendance records found to export.`);
  }

  const participantIds = Array.from(new Set(presentRecords.map((r) => r.participant_id)));
  const deptMap = new Map<string, string>();
  const teamNameMap = new Map<string, string>();

  if (isSupabaseConfigured && supabase && participantIds.length > 0) {
    const [partRes, tmRes] = await Promise.all([
      supabase.from('participants').select('id, branch, section').in('id', participantIds),
      supabase
        .from('team_members')
        .select('participant_id, teams(name)')
        .in('participant_id', participantIds),
    ]);

    if (!partRes.error && partRes.data) {
      for (const p of partRes.data as { id: string; branch: string; section?: string | null }[]) {
        deptMap.set(p.id, formatDept(p.branch, p.section));
      }
    }

    if (!tmRes.error && tmRes.data) {
      for (const tm of tmRes.data as {
        participant_id: string;
        teams?: { name?: string } | { name?: string }[] | null;
      }[]) {
        const joined = Array.isArray(tm.teams) ? tm.teams[0]?.name : tm.teams?.name;
        if (joined) teamNameMap.set(tm.participant_id, joined);
      }
    }
  } else {
    const db = getMockDb();
    const teamById = new Map(db.teams.map((t) => [t.id, t.name]));
    const tmByPart = new Map(db.team_members.map((tm) => [tm.participant_id, tm.team_id]));
    for (const p of db.participants) {
      deptMap.set(p.id, p.branch || '-');
      const tid = tmByPart.get(p.id);
      if (tid && teamById.has(tid)) {
        teamNameMap.set(p.id, teamById.get(tid)!);
      }
    }
  }

  const enriched = presentRecords
    .map((r) => ({
      teamName: r.team_name || teamNameMap.get(r.participant_id) || '-',
      name: r.participant_name || '-',
      rollNo: (r.roll_no || '-').toUpperCase(),
      dept: deptMap.get(r.participant_id) || '-',
    }))
    .sort((a, b) => a.teamName.localeCompare(b.teamName) || a.name.localeCompare(b.name));

  // Exact column proportions from Check-in .docx tblGrid:
  // 703.16, 1531.82, 1531.82, 2002.25, 1757.06
  const columns: PdfTableColumn[] = [
    { header: 'S.No', ratio: 703.16, align: 'center', maxChars: 6 },
    { header: 'Team Name', ratio: 1531.82, align: 'left', maxChars: 16 },
    { header: 'Name', ratio: 1531.82, align: 'left', maxChars: 16 },
    { header: 'Roll No', ratio: 2002.25, align: 'left', maxChars: 18 },
    { header: 'Dept', ratio: 1757.06, align: 'left', maxChars: 16 },
  ];

  await renderOfficialTablePdf({
    subtitle: options.subtitle,
    columns,
    rows: enriched.map((r, idx) => [String(idx + 1), r.teamName, r.name, r.rollNo, r.dept]),
    fileName: options.fileName,
  });

  return enriched.length;
}
