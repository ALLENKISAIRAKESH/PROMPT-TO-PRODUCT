import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as XLSX from 'xlsx';

export function exportRowsToExcel<T extends Record<string, unknown>>(
  rows: T[],
  sheetName: string,
  fileName: string,
): void {
  exportWorkbookToExcel([{ name: sheetName, rows }], fileName);
}

export function exportWorkbookToExcel(
  sheets: { name: string; rows: Record<string, unknown>[] }[],
  fileName: string,
): void {
  const workbook = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const data = sheet.rows.length > 0 ? sheet.rows : [{ Info: 'No records available' }];
    const worksheet = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name.slice(0, 31));
  }
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

function toWinAnsi(value: unknown): string {
  if (value === null || value === undefined) return '-';
  return String(value)
    .replace(/\u2014|\u2013/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .trim() || '-';
}

async function appendSectionToPdf(
  doc: PDFDocument,
  fontRegular: Awaited<ReturnType<PDFDocument['embedFont']>>,
  fontBold: Awaited<ReturnType<PDFDocument['embedFont']>>,
  title: string,
  rows: Record<string, unknown>[],
  subtitle?: string,
): Promise<void> {
  // Landscape A4
  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const margin = 32;
  const contentWidth = pageWidth - margin * 2;
  const rowHeight = 20;
  const headerHeight = 22;

  const keys = rows.length > 0 ? Object.keys(rows[0]) : ['Info'];
  const colWidth = contentWidth / keys.length;
  const maxCharsPerCol = Math.max(8, Math.floor((colWidth - 8) / 4.8));

  const truncate = (text: string) =>
    text.length > maxCharsPerCol ? `${text.slice(0, maxCharsPerCol - 3)}...` : text;

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const drawTitle = () => {
    page.drawText(toWinAnsi(title), {
      x: margin,
      y: y - 14,
      size: 14,
      font: fontBold,
      color: rgb(0.07, 0.09, 0.14),
    });
    const metaText = subtitle
      ? `${toWinAnsi(subtitle)}  |  Rows: ${rows.length}`
      : `Generated: ${new Date().toLocaleString().replace(/[^\x20-\x7E]/g, ' ')}  |  Rows: ${rows.length}`;
    page.drawText(metaText, {
      x: margin,
      y: y - 28,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.4, 0.45, 0.52),
    });
    y -= 42;
  };

  const drawTableHeader = () => {
    page.drawRectangle({
      x: margin,
      y: y - headerHeight,
      width: contentWidth,
      height: headerHeight,
      color: rgb(0.1, 0.12, 0.18),
    });
    keys.forEach((key, idx) => {
      page.drawText(truncate(toWinAnsi(key)), {
        x: margin + idx * colWidth + 4,
        y: y - 15,
        size: 8,
        font: fontBold,
        color: rgb(1, 1, 1),
      });
    });
    y -= headerHeight;
  };

  drawTitle();
  drawTableHeader();

  if (rows.length === 0) {
    page.drawText('No records available.', {
      x: margin + 4,
      y: y - 16,
      size: 9,
      font: fontRegular,
      color: rgb(0.4, 0.4, 0.45),
    });
  } else {
    rows.forEach((row, rIdx) => {
      if (y - rowHeight < margin) {
        page = doc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
        drawTableHeader();
      }
      if (rIdx % 2 === 1) {
        page.drawRectangle({
          x: margin,
          y: y - rowHeight,
          width: contentWidth,
          height: rowHeight,
          color: rgb(0.96, 0.97, 0.98),
        });
      }
      keys.forEach((key, cIdx) => {
        page.drawText(truncate(toWinAnsi(row[key])), {
          x: margin + cIdx * colWidth + 4,
          y: y - 13,
          size: 7.5,
          font: fontRegular,
          color: rgb(0.15, 0.18, 0.24),
        });
      });
      y -= rowHeight;
    });
  }
}

function triggerPdfDownload(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportRowsToPdf<T extends Record<string, unknown>>(
  rows: T[],
  title: string,
  fileName: string,
): Promise<void> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  await appendSectionToPdf(doc, fontRegular, fontBold, title, rows);
  const bytes = await doc.save();
  triggerPdfDownload(bytes, fileName);
}

export async function exportMultiSectionPdf(
  sections: { title: string; rows: Record<string, unknown>[] }[],
  fileName: string,
): Promise<void> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const generatedLabel = `Emergency Backup · ${new Date().toLocaleString().replace(/[^\x20-\x7E]/g, ' ')}`;
  for (const section of sections) {
    await appendSectionToPdf(doc, fontRegular, fontBold, section.title, section.rows, generatedLabel);
  }
  const bytes = await doc.save();
  triggerPdfDownload(bytes, fileName);
}
