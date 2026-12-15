import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { SeatingAllocation, SeatingRoom } from './seatingService';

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
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports either a Consolidated PDF or Room-wise PDF matching the official
 * Attendance template format (MLRITM + IIC banner, centered title block,
 * Date line, and bordered 6-column table:
 * S.No | Room No | Team ID | Team Name | Domain | Members).
 */
export async function downloadSeatingArrangementPdf(params: {
  rooms: SeatingRoom[];
  allocations: SeatingAllocation[];
  mode: 'consolidated' | 'room-wise';
  fileName?: string;
}): Promise<void> {
  const sortedRooms = [...params.rooms].sort((a, b) => a.sort_order - b.sort_order);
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

  // A4 Portrait: 595.28 x 841.89 pt (matching official Attendance template)
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const marginX = 56;
  const usableWidth = pageWidth - marginX * 2;
  const marginBottom = 48;

  const colWidths = [
    usableWidth * 0.09, // S.No
    usableWidth * 0.15, // Room No
    usableWidth * 0.14, // Team ID
    usableWidth * 0.27, // Team Name
    usableWidth * 0.24, // Domain
    usableWidth * 0.11, // Members
  ];
  const headers = ['S.No', 'Room No', 'Team ID', 'Team Name', 'Domain', 'Members'];

  const borderColor = rgb(0.15, 0.15, 0.15);
  const headerFill = rgb(0.95, 0.96, 0.98);
  const textColor = rgb(0.08, 0.08, 0.08);
  const rowHeight = 22;
  const headerRowHeight = 24;
  const dateStr = new Date().toLocaleDateString('en-GB'); // DD/MM/YYYY

  const drawPageHeader = (
    page: ReturnType<typeof pdfDoc.addPage>,
    subtitleLine: string,
    rightMeta?: string,
  ): number => {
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
      { text: subtitleLine, bold: true, size: 11.5 },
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

    if (rightMeta) {
      const rw = fontBold.widthOfTextAtSize(rightMeta, 10.5);
      page.drawText(rightMeta, {
        x: pageWidth - marginX - rw,
        y,
        size: 10.5,
        font: fontBold,
        color: textColor,
      });
    }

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
      const lw = fontBold.widthOfTextAtSize(label, 9.5);
      page.drawText(label, {
        x: x + (w - lw) / 2,
        y: topY - headerRowHeight + 7.5,
        size: 9.5,
        font: fontBold,
        color: textColor,
      });
      x += w;
    }
    return topY - headerRowHeight;
  };

  const drawDataRow = (page: ReturnType<typeof pdfDoc.addPage>, y: number, cells: string[]) => {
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
      const txt = cells[i];
      if (i === 0 || i === 5) {
        const cw = font.widthOfTextAtSize(txt, 9);
        page.drawText(txt, {
          x: x + (w - cw) / 2,
          y: y - rowHeight + 7,
          size: 9,
          font,
          color: textColor,
        });
      } else {
        page.drawText(txt, {
          x: x + 5,
          y: y - rowHeight + 7,
          size: 9,
          font,
          color: textColor,
        });
      }
      x += w;
    }
  };

  if (params.mode === 'room-wise') {
    for (const room of sortedRooms) {
      const roomRows = params.allocations
        .filter((a) => a.room_id === room.id)
        .sort((a, b) => a.slot_index - b.slot_index);

      const subtitle = `Seating Arrangement — ${room.room_name}`;
      const meta = `Capacity: ${roomRows.length}/${room.capacity} Teams`;

      let page = pdfDoc.addPage([pageWidth, pageHeight]);
      let y = drawPageHeader(page, subtitle, meta);
      y = drawTableHeader(page, y);

      if (roomRows.length === 0) {
        page.drawText('No teams allocated to this room.', {
          x: marginX + 6,
          y: y - 16,
          size: 9.5,
          font,
          color: rgb(0.45, 0.45, 0.45),
        });
        continue;
      }

      roomRows.forEach((item, idx) => {
        if (y - rowHeight < marginBottom) {
          page = pdfDoc.addPage([pageWidth, pageHeight]);
          y = drawPageHeader(page, subtitle, meta);
          y = drawTableHeader(page, y);
        }

        drawDataRow(page, y, [
          String(idx + 1),
          fitText(room.room_name, 12),
          fitText(item.team_code, 10),
          fitText(item.team_name, 20),
          fitText(item.domain || 'Unassigned', 18),
          String(item.member_count),
        ]);
        y -= rowHeight;
      });
    }
  } else {
    const subtitle = 'Seating Arrangement (Consolidated)';
    const meta = `Total: ${params.allocations.length} Teams`;
    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let y = drawPageHeader(page, subtitle, meta);
    y = drawTableHeader(page, y);

    let sno = 1;
    for (const room of sortedRooms) {
      const roomRows = params.allocations
        .filter((a) => a.room_id === room.id)
        .sort((a, b) => a.slot_index - b.slot_index);

      for (const item of roomRows) {
        if (y - rowHeight < marginBottom) {
          page = pdfDoc.addPage([pageWidth, pageHeight]);
          y = drawPageHeader(page, subtitle, meta);
          y = drawTableHeader(page, y);
        }

        drawDataRow(page, y, [
          String(sno++),
          fitText(room.room_name, 12),
          fitText(item.team_code, 10),
          fitText(item.team_name, 20),
          fitText(item.domain || 'Unassigned', 18),
          String(item.member_count),
        ]);
        y -= rowHeight;
      }
    }
  }

  const pdfBytes = await pdfDoc.save();
  const defaultName =
    params.mode === 'room-wise'
      ? 'ptp-seating-room-wise.pdf'
      : 'ptp-seating-consolidated.pdf';
  triggerPdfDownload(pdfBytes, params.fileName ?? defaultName);
}
