/**
 * Durable Certificate Generation Worker
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... CANONICAL_PUBLIC_URL=https://... node worker/certificateWorker.mjs
 *
 * Claims queued jobs via `ptp_claim_certificate_jobs` (FOR UPDATE SKIP LOCKED + lease fencing),
 * renders genuine PDF + QR using pdf-lib & qrcode, uploads to private `ptp-certificates` bucket,
 * and finalizes atomically via `ptp_finalize_certificate_job`.
 */
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const CANONICAL_PUBLIC_URL = (process.env.CANONICAL_PUBLIC_URL || 'https://prompttoproduct.vercel.app').replace(/\/+$/, '');
const CONCURRENCY = Math.max(1, Math.min(10, Number(process.env.WORKER_CONCURRENCY || 5)));
const POLL_INTERVAL_MS = Number(process.env.WORKER_POLL_MS || 2000);
const RECONCILE_INTERVAL_MS = Number(process.env.RECONCILE_INTERVAL_MS || 30000);

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function parseHexRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 0.07, g: 0.09, b: 0.15 };
  return {
    r: parseInt(clean.slice(0, 2), 16) / 255,
    g: parseInt(clean.slice(2, 4), 16) / 255,
    b: parseInt(clean.slice(4, 6), 16) / 255,
  };
}

async function renderPdf({ templateBytes, mimeType, fields, snapshot, verifyUrl }) {
  let pdfDoc;
  let page;

  if (mimeType === 'application/pdf') {
    pdfDoc = await PDFDocument.load(templateBytes, { ignoreEncryption: false });
    page = pdfDoc.getPage(0);
  } else {
    pdfDoc = await PDFDocument.create();
    const img =
      mimeType === 'image/png'
        ? await pdfDoc.embedPng(templateBytes)
        : await pdfDoc.embedJpg(templateBytes);
    const dims = img.scale(1);
    const scale = Math.min(1, 842 / Math.max(dims.width, dims.height));
    const pageW = Math.round(dims.width * scale);
    const pageH = Math.round(dims.height * scale);
    page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
  }

  const { width: pageW, height: pageH } = page.getSize();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    width: 180,
    margin: 1,
    errorCorrectionLevel: 'L',
  });
  const qrImage = await pdfDoc.embedPng(qrBuffer);

  for (const field of fields || []) {
    if (field.enabled === false) continue;
    const boxX = Math.max(0, Math.min(1, field.x)) * pageW;
    const boxW = Math.max(0.04, Math.min(1, field.width)) * pageW;
    const boxH = Math.max(0.03, Math.min(1, field.height)) * pageH;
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

    const rawText = String(snapshot?.[field.key] ?? '').trim();
    if (!rawText) continue;

    const safeText = rawText.replace(/[^\x20-\xFF]/g, '?');
    const font = field.key === 'recipientName' ? fontBold : fontRegular;
    let fontSize = Math.max(8, Math.min(72, Number(field.fontSize) || 18));
    while (fontSize > 8 && font.widthOfTextAtSize(safeText, fontSize) > boxW) {
      fontSize -= 1;
    }

    const textWidth = font.widthOfTextAtSize(safeText, fontSize);
    let drawX = boxX;
    if (field.align === 'center') drawX = boxX + Math.max(0, (boxW - textWidth) / 2);
    else if (field.align === 'right') drawX = boxX + Math.max(0, boxW - textWidth);

    const drawY = Math.max(4, boxBottomY + (boxH - fontSize) / 2);
    const { r, g, b } = parseHexRgb(field.color);
    page.drawText(safeText, { x: drawX, y: drawY, size: fontSize, font, color: rgb(r, g, b) });
  }

  return pdfDoc.save({ useObjectStreams: true });
}

async function processJob(job) {
  try {
    const { data: template, error: tplErr } = await supabase
      .from('ptp_certificate_templates')
      .select('*')
      .eq('id', job.template_id)
      .single();
    if (tplErr || !template) throw new Error(tplErr?.message || 'Template not found');

    const { data: blob, error: dlErr } = await supabase.storage
      .from('ptp-certificate-templates')
      .download(template.storage_key);
    if (dlErr || !blob) throw new Error(dlErr?.message || 'Template download failed');

    const templateBytes = new Uint8Array(await blob.arrayBuffer());
    const publicId = String(job.snapshot_json?.publicId || '');
    const verifyUrl = `${CANONICAL_PUBLIC_URL}/verify?id=${encodeURIComponent(publicId)}`;

    const pdfBytes = await renderPdf({
      templateBytes,
      mimeType: template.mime_type,
      fields: template.layout_json,
      snapshot: job.snapshot_json,
      verifyUrl,
    });

    const checksum = crypto.createHash('sha256').update(pdfBytes).digest('hex');
    const storageKey = `${job.event_id}/${job.entitlement_id}/rev-${job.issuance_revision}.pdf`;

    const { error: upErr } = await supabase.storage
      .from('ptp-certificates')
      .upload(storageKey, pdfBytes, { contentType: 'application/pdf', upsert: true });
    if (upErr) throw new Error(upErr.message);

    const { data: finRes, error: finErr } = await supabase.rpc('ptp_finalize_certificate_job', {
      p_job_id: job.id,
      p_lease_token: job.lease_token,
      p_storage_key: storageKey,
      p_checksum: checksum,
    });
    if (finErr || !finRes?.ok) {
      throw new Error(finErr?.message || finRes?.error || 'Finalize failed');
    }
    console.log(`[issued] ${finRes.publicId} -> ${storageKey}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[job-error] ${job.id}: ${msg}`);
    await supabase.rpc('ptp_fail_certificate_job', {
      p_job_id: job.id,
      p_lease_token: job.lease_token,
      p_error: msg,
    });
  }
}

async function loop() {
  console.log(`Certificate worker started (concurrency=${CONCURRENCY})`);
  let lastReconcileAt = 0;

  while (true) {
    const now = Date.now();
    if (now - lastReconcileAt >= RECONCILE_INTERVAL_MS) {
      lastReconcileAt = now;
      const { data: recData, error: recErr } = await supabase.rpc('ptp_reconcile_certificate_jobs', {
        p_event_id: 'PTP-2026',
      });
      if (recErr) {
        console.error('Reconcile error:', recErr.message);
      } else if (recData?.enqueuedCount > 0 || recData?.flaggedForReview > 0) {
        console.log(
          `[reconcile] enqueued=${recData.enqueuedCount} flagged=${recData.flaggedForReview}`,
        );
      }
    }

    const { data: jobs, error } = await supabase.rpc('ptp_claim_certificate_jobs', {
      p_limit: CONCURRENCY,
      p_lease_seconds: 60,
    });

    if (error) {
      console.error('Claim error:', error.message);
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      continue;
    }

    if (!jobs || jobs.length === 0) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      continue;
    }

    await Promise.all(jobs.map((job) => processJob(job)));
  }
}

loop().catch((err) => {
  console.error('Worker fatal error:', err);
  process.exit(1);
});
