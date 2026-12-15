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
 * Exports either a Consolidated PDF (all rooms sequentially) or a Room-wise PDF
 * (each room starts on a fresh page) with Room Number, Team ID, Team Name,
 * Domain, and Member Count.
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

  const pageWidth = 595.28; // A4 portrait
  const pageHeight = 841.89;
  const marginX = 42;
  const usableWidth = pageWidth - marginX * 2;
  const marginBottom = 42;

  const colWidths = [
    usableWidth * 0.16, // Room
    usableWidth * 0.14, // Team ID
    usableWidth * 0.28, // Team Name
    usableWidth * 0.28, // Domain
    usableWidth * 0.14, // Members
  ];
  const headers = ['Room No', 'Team ID', 'Team Name', 'Domain', 'Members'];

  const borderColor = rgb(0.18, 0.18, 0.18);
  const headerFill = rgb(0.93, 0.95, 0.98);
  const textColor = rgb(0.08, 0.08, 0.08);
  const rowHeight = 22;
  const headerRowHeight = 24;

  const drawDocBanner = (page: ReturnType<typeof pdfDoc.addPage>, subtitle: string): number => {
    let y = pageHeight - 36;
    const title = 'Prompt to Product (PTP-2026) — Seating Arrangement';
    const tw = fontBold.widthOfTextAtSize(title, 13);
    page.drawText(title, {
      x: (pageWidth - tw) / 2,
      y,
      size: 13,
      font: fontBold,
      color: textColor,
    });
    y -= 16;

    const sw = font.widthOfTextAtSize(subtitle, 10.5);
    page.drawText(subtitle, {
      x: (pageWidth - sw) / 2,
      y,
      size: 10.5,
      font,
      color: rgb(0.3, 0.3, 0.3),
    });
    y -= 20;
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

  if (params.mode === 'room-wise') {
    for (const room of sortedRooms) {
      const roomRows = params.allocations
        .filter((a) => a.room_id === room.id)
        .sort((a, b) => a.slot_index - b.slot_index);

      let page = pdfDoc.addPage([pageWidth, pageHeight]);
      let y = drawDocBanner(
        page,
        `Room: ${room.room_name} · Allocated: ${roomRows.length} / ${room.capacity} teams`,
      );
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

      for (const item of roomRows) {
        if (y - rowHeight < marginBottom) {
          page = pdfDoc.addPage([pageWidth, pageHeight]);
          y = drawDocBanner(page, `Room: ${room.room_name} (continued)`);
          y = drawTableHeader(page, y);
        }

        const cells = [
          fitText(room.room_name, 14),
          fitText(item.team_code, 12),
          fitText(item.team_name, 22),
          fitText(item.domain || 'Unassigned', 22),
          String(item.member_count),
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
            borderWidth: 0.6,
          });
          const txt = cells[i];
          if (i === 4) {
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
        y -= rowHeight;
      }
    }
  } else {
    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let y = drawDocBanner(
      page,
      `Consolidated Allocation · ${params.allocations.length} teams across ${sortedRooms.length} rooms`,
    );
    y = drawTableHeader(page, y);

    for (const room of sortedRooms) {
      const roomRows = params.allocations
        .filter((a) => a.room_id === room.id)
        .sort((a, b) => a.slot_index - b.slot_index);

      for (const item of roomRows) {
        if (y - rowHeight < marginBottom) {
          page = pdfDoc.addPage([pageWidth, pageHeight]);
          y = drawDocBanner(page, 'Consolidated Allocation (continued)');
          y = drawTableHeader(page, y);
        }

        const cells = [
          fitText(room.room_name, 14),
          fitText(item.team_code, 12),
          fitText(item.team_name, 22),
          fitText(item.domain || 'Unassigned', 22),
          String(item.member_count),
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
            borderWidth: 0.6,
          });
          const txt = cells[i];
          if (i === 4) {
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
