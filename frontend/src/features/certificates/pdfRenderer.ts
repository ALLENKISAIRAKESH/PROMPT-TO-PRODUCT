import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import type { TemplateField } from './types';

export interface RenderCertificateInput {
  templateBytes: Uint8Array;
  mimeType: 'image/png' | 'image/jpeg' | 'application/pdf';
  fields: TemplateField[];
  values: Record<string, string>;
  verifyUrl: string;
  draftWatermark?: boolean;
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 0.07, g: 0.09, b: 0.15 };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16) / 255,
    g: parseInt(clean.slice(2, 4), 16) / 255,
    b: parseInt(clean.slice(4, 6), 16) / 255,
  };
}

/**
 * Generates a PDF certificate from a PNG/JPEG or single-page PDF blank template
 * using normalized top-left coordinates (0..1) mapped to PDF bottom-left coordinates.
 */
export async function renderCertificatePdf(input: RenderCertificateInput): Promise<Uint8Array> {
  let pdfDoc: PDFDocument;
  let page;

  if (input.mimeType === 'application/pdf') {
    const srcDoc = await PDFDocument.load(input.templateBytes, { ignoreEncryption: false });
    if (srcDoc.getPageCount() !== 1) {
      throw new Error('PDF template must be exactly 1 page.');
    }
    pdfDoc = srcDoc;
    page = pdfDoc.getPage(0);
  } else {
    pdfDoc = await PDFDocument.create();
    const embeddedImage =
      input.mimeType === 'image/png'
        ? await pdfDoc.embedPng(input.templateBytes)
        : await pdfDoc.embedJpg(input.templateBytes);

    const dims = embeddedImage.scale(1);
    const maxDim = 842;
    const scale = Math.min(1, maxDim / Math.max(dims.width, dims.height));
    const pageW = Math.round(dims.width * scale);
    const pageH = Math.round(dims.height * scale);

    page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width: pageW,
      height: pageH,
    });
  }

  const { width: pageW, height: pageH } = page.getSize();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Generate genuine QR PNG bytes
  const qrDataUrl = await QRCode.toDataURL(input.verifyUrl, {
    width: 512,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#000000', light: '#ffffff' },
  });
  const qrBase64 = qrDataUrl.split(',')[1] ?? '';
  const qrBytes = Uint8Array.from(atob(qrBase64), (c) => c.charCodeAt(0));
  const qrImage = await pdfDoc.embedPng(qrBytes);

  for (const field of input.fields) {
    if (field.enabled === false) continue;
    const boxX = Math.max(0, Math.min(1, field.x)) * pageW;
    const boxW = Math.max(0.04, Math.min(1, field.width)) * pageW;
    const boxH = Math.max(0.03, Math.min(1, field.height)) * pageH;
    // Convert top-left Y to PDF bottom-left Y
    const boxTopY = Math.max(0, Math.min(1, field.y)) * pageH;
    const boxBottomY = pageH - boxTopY - boxH;

    if (field.key === 'qrCode') {
      const size = Math.min(boxW, boxH);
      page.drawImage(qrImage, {
        x: boxX,
        y: Math.max(0, boxBottomY + (boxH - size) / 2),
        width: size,
        height: size,
      });
      continue;
    }

    const rawText = (input.values[field.key] ?? '').trim();
    if (!rawText) continue;

    // Strip non-WinAnsi characters safely if standard font is used, preserving readable fallback
    const safeText = rawText.replace(/[^\x20-\xFF]/g, '?');
    const font = field.key === 'recipientName' ? fontBold : fontRegular;
    let fontSize = Math.max(8, Math.min(72, field.fontSize || 18));

    // Auto-shrink font size on overflow
    while (fontSize > 8 && font.widthOfTextAtSize(safeText, fontSize) > boxW) {
      fontSize -= 1;
    }

    const textWidth = font.widthOfTextAtSize(safeText, fontSize);
    let drawX = boxX;
    if (field.align === 'center') {
      drawX = boxX + Math.max(0, (boxW - textWidth) / 2);
    } else if (field.align === 'right') {
      drawX = boxX + Math.max(0, boxW - textWidth);
    }

    const drawY = Math.max(4, boxBottomY + (boxH - fontSize) / 2);
    const { r, g, b } = parseHexRgb(field.color || '#111827');

    page.drawText(safeText, {
      x: drawX,
      y: drawY,
      size: fontSize,
      font,
      color: rgb(r, g, b),
    });
  }

  if (input.draftWatermark) {
    page.drawText('DRAFT PREVIEW — NOT VALID', {
      x: pageW * 0.18,
      y: pageH * 0.45,
      size: 32,
      font: fontBold,
      color: rgb(0.85, 0.2, 0.2),
      opacity: 0.28,
      rotate: degrees(25),
    });
  }

  return pdfDoc.save();
}
