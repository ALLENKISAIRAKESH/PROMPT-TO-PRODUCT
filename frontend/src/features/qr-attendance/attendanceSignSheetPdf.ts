import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getMockDb } from '../../services/mockStore';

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
        const dept = p.branch
          ? p.section
            ? `${p.branch} (${p.section})`
            : p.branch
          : '-';
        rows.push({
          sno: sno++,
          rollNo: (p.roll_no || '-').toUpperCase(),
          name: p.name || '-',
          dept,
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

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Embed official MLRITM + IIC banner extracted from the reference .docx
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
  const usableWidth = pageWidth - marginX * 2; // ~483.28 pt
  const marginBottom = 48;

  // Exact column proportions from .docx tblGrid: 846, 1843, 2409, 2114, 1804 (sum = 9016)
  const colRatios = [846 / 9016, 1843 / 9016, 2409 / 9016, 2114 / 9016, 1804 / 9016];
  const colWidths = colRatios.map((r) => r * usableWidth);
  const headers = ['S.No', 'Roll No', 'Name', 'Dept', 'Signature'];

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
      { text: 'Attendance sheet', bold: true, size: 11.5 },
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
    for (let i = 0; i < headers.length; i++) {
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
      const label = headers[i];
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

  for (const row of rows) {
    if (y - rowHeight < marginBottom) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = drawPageHeader(page);
      y = drawTableHeader(page, y);
    }

    const cells = [
      String(row.sno),
      fitText(row.rollNo, 16),
      fitText(row.name, 22),
      fitText(row.dept, 18),
      '', // Blank Signature column
    ];

    let x = marginX;
    for (let i = 0; i < cells.length; i++) {
      const w = colWidths[i];
      page.drawRectangle({
        x,
        y: y - rowHeight,
        width: w,
        height: rowHeight,
        borderColor,
        borderWidth: 0.65,
      });

      if (cells[i]) {
        const fontSize = 9.5;
        if (i === 0) {
          // Center S.No
          const tw = font.widthOfTextAtSize(cells[i], fontSize);
          page.drawText(cells[i], {
            x: x + (w - tw) / 2,
            y: y - rowHeight + 7,
            size: fontSize,
            font,
            color: textColor,
          });
        } else {
          page.drawText(cells[i], {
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
  triggerPdfDownload(pdfBytes, fileName);

  return { rowCount: rows.length, teamCount };
}
