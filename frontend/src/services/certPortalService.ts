import { certSupabase, CERT_SUPABASE_URL } from '../lib/certSupabase';
import type { TemplateField } from '../features/certificates/types';

export const CERT_BUCKET = 'cert-templates';

export const LINKEDIN_URL = 'https://www.linkedin.com/company/tiic-mlritm/posts/';
export const INSTAGRAM_URL =
  'https://www.instagram.com/iic_mlritm?evlk=MTA4bzJ6M2w0MmdqdA==';

export const DEFAULT_PORTAL_TEMPLATE_FIELDS: TemplateField[] = [
  {
    id: 'f-name',
    key: 'recipientName',
    label: 'Recipient Name',
    enabled: true,
    x: 0.149,
    y: 0.461,
    width: 0.7,
    height: 0.1,
    fontSize: 28,
    color: '#111827',
    align: 'center',
  },
  {
    id: 'f-team',
    key: 'teamDisplay',
    label: 'Team',
    enabled: false,
    x: 0.2,
    y: 0.54,
    width: 0.6,
    height: 0.06,
    fontSize: 14,
    color: '#374151',
    align: 'center',
  },
  {
    id: 'f-event',
    key: 'eventName',
    label: 'Event Name',
    enabled: false,
    x: 0.25,
    y: 0.25,
    width: 0.5,
    height: 0.06,
    fontSize: 16,
    color: '#1f2937',
    align: 'center',
  },
  {
    id: 'f-category',
    key: 'category',
    label: 'Category',
    enabled: false,
    x: 0.25,
    y: 0.33,
    width: 0.5,
    height: 0.05,
    fontSize: 14,
    color: '#374151',
    align: 'center',
  },
  {
    id: 'f-id',
    key: 'publicId',
    label: 'Certificate ID',
    enabled: true,
    x: 0.55,
    y: 0.887,
    width: 0.45,
    height: 0.05,
    fontSize: 11,
    color: '#4b5563',
    align: 'left',
  },
  {
    id: 'f-date',
    key: 'issueDate',
    label: 'Issue Date',
    enabled: true,
    x: 0.06,
    y: 0.782,
    width: 0.35,
    height: 0.05,
    fontSize: 11,
    color: '#4b5563',
    align: 'left',
  },
  {
    id: 'f-qr',
    key: 'qrCode',
    label: 'Verification QR',
    enabled: true,
    x: 0.746,
    y: 0.702,
    width: 0.13,
    height: 0.18,
    fontSize: 10,
    color: '#000000',
    align: 'center',
  },
];

export interface CertTemplateRow {
  id: string;
  name: string;
  mime_type: 'image/png' | 'image/jpeg' | 'application/pdf';
  storage_path: string;
  layout_json: TemplateField[];
  is_active: boolean;
  created_at: string;
}

export interface CertPortalSettingsRow {
  id: string;
  enabled_team_codes: string[];
  active_template_id: string | null;
  issue_date: string;
  event_name: string;
  category: string;
  updated_at: string;
}

export interface CertIssuedCredentialRow {
  id: string;
  public_id: string;
  roll_no: string;
  recipient_name: string;
  team_code: string;
  team_name: string;
  dept: string;
  category: string;
  issue_date: string;
  event_name: string;
  status: 'issued' | 'revoked';
  issued_at: string;
  revoked_at: string | null;
  revocation_reason: string | null;
}

export interface PortalStateBundle {
  settings: CertPortalSettingsRow;
  activeTemplate: CertTemplateRow | null;
  schemaMissing: boolean;
  errorMessage?: string;
}

export function makePublicCredentialId(teamCode: string, rollNo: string): string {
  const cleanTeam = teamCode.trim().toUpperCase().replace(/^HS-/, '');
  const cleanRoll = rollNo.trim().toUpperCase();
  return `PTP2026-${cleanTeam}-${cleanRoll}`;
}

export const WINNER_CERTS_SETTINGS_ID = 'winner_certs_2026';

export function makeWinnerCredentialId(teamCode: string, rollNo: string): string {
  const cleanTeam = teamCode.trim().toUpperCase().replace(/^HS-/, '');
  const cleanRoll = rollNo.trim().toUpperCase();
  return `PTP2026-WIN-${cleanTeam}-${cleanRoll}`;
}

export function getPublicTemplateUrl(storagePath: string): string {
  const { data } = certSupabase.storage.from(CERT_BUCKET).getPublicUrl(storagePath);
  if (data?.publicUrl) return data.publicUrl;
  return `${CERT_SUPABASE_URL}/storage/v1/object/public/${CERT_BUCKET}/${storagePath}`;
}

export async function validatePortalTemplateFile(file: File): Promise<
  | {
      ok: true;
      mimeType: 'image/png' | 'image/jpeg' | 'application/pdf';
      bytes: Uint8Array;
    }
  | { ok: false; error: string }
> {
  const maxBytes = 10 * 1024 * 1024;
  if (file.size === 0 || file.size > maxBytes) {
    return { ok: false, error: 'Template file must be between 1 byte and 10 MB.' };
  }
  const buf = new Uint8Array(await file.arrayBuffer());
  const isPng =
    buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPdf =
    buf.length >= 5 &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d;

  if (isPng) return { ok: true, mimeType: 'image/png', bytes: buf };
  if (isJpeg) return { ok: true, mimeType: 'image/jpeg', bytes: buf };
  if (isPdf) return { ok: true, mimeType: 'application/pdf', bytes: buf };
  return { ok: false, error: 'Only PNG, JPEG, or PDF certificate templates are supported.' };
}

export async function fetchTemplateBytes(template: CertTemplateRow): Promise<Uint8Array> {
  const url = getPublicTemplateUrl(template.storage_path);
  try {
    const res = await fetch(url);
    if (res.ok) {
      return new Uint8Array(await res.arrayBuffer());
    }
  } catch {
    // fallback to storage download API below
  }
  const { data, error } = await certSupabase.storage.from(CERT_BUCKET).download(template.storage_path);
  if (error || !data) {
    throw new Error(error?.message || 'Unable to download active certificate template file.');
  }
  return new Uint8Array(await data.arrayBuffer());
}

export async function getPortalState(settingsId = 'main'): Promise<PortalStateBundle> {
  const isWinnerPortal = settingsId === WINNER_CERTS_SETTINGS_ID;
  const fallbackSettings: CertPortalSettingsRow = {
    id: settingsId,
    enabled_team_codes: [],
    active_template_id: null,
    issue_date: isWinnerPortal ? 'Dec 24, 2026' : 'Dec 16, 2026',
    event_name: 'Prompt to Product',
    category: isWinnerPortal ? 'Winner' : 'Participation',
    updated_at: new Date().toISOString(),
  };

  const { data: settingsRow, error: settingsErr } = await certSupabase
    .from('cert_portal_settings')
    .select('*')
    .eq('id', settingsId)
    .maybeSingle();

  if (settingsErr) {
    const missing =
      settingsErr.code === '42P01' ||
      settingsErr.message?.includes('does not exist') ||
      settingsErr.message?.includes('schema cache');
    return {
      settings: fallbackSettings,
      activeTemplate: null,
      schemaMissing: missing,
      errorMessage: settingsErr.message,
    };
  }

  const normalizedSettings: CertPortalSettingsRow = settingsRow
    ? {
        ...fallbackSettings,
        ...settingsRow,
        enabled_team_codes: Array.isArray(settingsRow.enabled_team_codes)
          ? settingsRow.enabled_team_codes.map((c: unknown) => String(c).toUpperCase())
          : [],
      }
    : fallbackSettings;

  let activeTemplate: CertTemplateRow | null = null;
  if (normalizedSettings.active_template_id) {
    const { data: tmpl } = await certSupabase
      .from('cert_templates')
      .select('*')
      .eq('id', normalizedSettings.active_template_id)
      .maybeSingle();
    if (tmpl) activeTemplate = tmpl as CertTemplateRow;
  }

  if (!activeTemplate && settingsId === 'main') {
    const { data: latestTmpl } = await certSupabase
      .from('cert_templates')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (latestTmpl) activeTemplate = latestTmpl as CertTemplateRow;
  }

  return {
    settings: normalizedSettings,
    activeTemplate,
    schemaMissing: false,
  };
}

export async function saveEnabledTeamCodes(
  teamCodes: string[],
  currentSettings?: Partial<CertPortalSettingsRow>,
  settingsId = 'main',
): Promise<void> {
  const isWinnerPortal = settingsId === WINNER_CERTS_SETTINGS_ID;
  const uniqueUpper = Array.from(new Set(teamCodes.map((c) => c.trim().toUpperCase())));
  const payload = {
    id: settingsId,
    enabled_team_codes: uniqueUpper,
    active_template_id: currentSettings?.active_template_id ?? null,
    issue_date: currentSettings?.issue_date ?? (isWinnerPortal ? 'Dec 24, 2026' : 'Dec 16, 2026'),
    event_name: currentSettings?.event_name ?? 'Prompt to Product',
    category: currentSettings?.category ?? (isWinnerPortal ? 'Winner' : 'Participation'),
    updated_at: new Date().toISOString(),
  };
  const { error } = await certSupabase
    .from('cert_portal_settings')
    .upsert(payload, { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export async function saveTemplateConfig(params: {
  file?: File | null;
  existingTemplateId?: string | null;
  name: string;
  fields: TemplateField[];
  issueDate: string;
  eventName: string;
  category: string;
  enabledTeamCodes: string[];
  settingsId?: string;
}): Promise<CertTemplateRow> {
  const targetSettingsId = params.settingsId || 'main';
  const isMain = targetSettingsId === 'main';
  let templateRow: CertTemplateRow | null = null;

  if (params.file) {
    const check = await validatePortalTemplateFile(params.file);
    if (!check.ok) throw new Error(check.error);

    const ext =
      check.mimeType === 'application/pdf'
        ? 'pdf'
        : check.mimeType === 'image/jpeg'
          ? 'jpg'
          : 'png';
    const safePath = `templates/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: uploadErr } = await certSupabase.storage
      .from(CERT_BUCKET)
      .upload(safePath, check.bytes, {
        contentType: check.mimeType,
        upsert: true,
      });
    if (uploadErr) throw new Error(`Template upload failed: ${uploadErr.message}`);

    if (isMain) {
      await certSupabase.from('cert_templates').update({ is_active: false }).eq('is_active', true);
    }

    const { data: inserted, error: insertErr } = await certSupabase
      .from('cert_templates')
      .insert({
        name: params.name.trim() || 'Prompt to Product Certificate',
        mime_type: check.mimeType,
        storage_path: safePath,
        layout_json: params.fields,
        is_active: isMain,
      })
      .select('*')
      .single();

    if (insertErr || !inserted) {
      throw new Error(insertErr?.message || 'Failed to save template record.');
    }
    templateRow = inserted as CertTemplateRow;
  } else if (params.existingTemplateId) {
    const { data: updated, error: updErr } = await certSupabase
      .from('cert_templates')
      .update({
        name: params.name.trim() || 'Prompt to Product Certificate',
        layout_json: params.fields,
        is_active: isMain,
      })
      .eq('id', params.existingTemplateId)
      .select('*')
      .single();
    if (updErr || !updated) {
      throw new Error(updErr?.message || 'Failed to update active template layout.');
    }
    templateRow = updated as CertTemplateRow;
  } else {
    throw new Error('Please upload a certificate template image or PDF first.');
  }

  const { error: settingsErr } = await certSupabase.from('cert_portal_settings').upsert(
    {
      id: targetSettingsId,
      enabled_team_codes: params.enabledTeamCodes,
      active_template_id: templateRow.id,
      issue_date: params.issueDate.trim() || (isMain ? 'Dec 16, 2026' : 'Dec 24, 2026'),
      event_name: params.eventName.trim() || 'Prompt to Product',
      category: params.category.trim() || (isMain ? 'Participation' : 'Winner'),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );
  if (settingsErr) throw new Error(settingsErr.message);

  return templateRow;
}

export async function recordIssuedCredential(params: {
  publicId: string;
  rollNo: string;
  recipientName: string;
  teamCode: string;
  teamName: string;
  dept: string;
  category: string;
  issueDate: string;
  eventName: string;
}): Promise<CertIssuedCredentialRow> {
  const { data, error } = await certSupabase.rpc('cert_record_credential', {
    p_public_id: params.publicId,
    p_roll_no: params.rollNo,
    p_recipient_name: params.recipientName,
    p_team_code: params.teamCode,
    p_team_name: params.teamName,
    p_dept: params.dept,
    p_category: params.category,
    p_issue_date: params.issueDate,
    p_event_name: params.eventName,
  });

  if (error) {
    throw new Error(error.message);
  }
  return data as CertIssuedCredentialRow;
}

export interface PortalVerifyResult {
  status: 'valid' | 'revoked' | 'not_found';
  public_id?: string;
  roll_no?: string;
  recipient_name?: string;
  team_code?: string;
  team_name?: string;
  dept?: string;
  category?: string;
  issue_date?: string;
  event_name?: string;
  issued_at?: string;
  revoked_at?: string | null;
  revocation_reason?: string | null;
}

export async function verifyCredentialById(publicId: string): Promise<PortalVerifyResult> {
  const clean = publicId.trim();
  if (!clean) return { status: 'not_found' };

  const { data, error } = await certSupabase.rpc('cert_verify_credential', {
    p_public_id: clean,
  });

  if (!error && data) {
    return data as PortalVerifyResult;
  }

  const { data: row } = await certSupabase
    .from('cert_issued_credentials')
    .select('*')
    .ilike('public_id', clean)
    .maybeSingle();

  if (!row) return { status: 'not_found' };
  const cred = row as CertIssuedCredentialRow;
  return {
    status: cred.status === 'revoked' ? 'revoked' : 'valid',
    public_id: cred.public_id,
    roll_no: cred.roll_no,
    recipient_name: cred.recipient_name,
    team_code: cred.team_code,
    team_name: cred.team_name,
    dept: cred.dept,
    category: cred.category,
    issue_date: cred.issue_date,
    event_name: cred.event_name,
    issued_at: cred.issued_at,
    revoked_at: cred.revoked_at,
    revocation_reason: cred.revocation_reason,
  };
}

export async function listIssuedCredentials(): Promise<CertIssuedCredentialRow[]> {
  const { data, error } = await certSupabase
    .from('cert_issued_credentials')
    .select('*')
    .order('issued_at', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as CertIssuedCredentialRow[];
}

export async function setCredentialStatus(
  id: string,
  status: 'issued' | 'revoked',
  reason?: string,
): Promise<void> {
  const payload =
    status === 'revoked'
      ? {
          status: 'revoked',
          revoked_at: new Date().toISOString(),
          revocation_reason: reason?.trim() || 'Revoked by administrator',
        }
      : {
          status: 'issued',
          revoked_at: null,
          revocation_reason: null,
        };
  const { error } = await certSupabase.from('cert_issued_credentials').update(payload).eq('id', id);
  if (error) throw new Error(error.message);
}

export interface CertFeedbackRow {
  id: string;
  team_code: string;
  team_name: string;
  roll_no: string;
  participant_name: string;
  feedback_text: string;
  created_at: string;
}

export async function submitPortalFeedback(params: {
  teamCode: string;
  teamName: string;
  rollNo: string;
  participantName: string;
  feedbackText: string;
}): Promise<void> {
  const { error } = await certSupabase.rpc('cert_submit_feedback', {
    p_team_code: params.teamCode,
    p_team_name: params.teamName,
    p_roll_no: params.rollNo,
    p_participant_name: params.participantName,
    p_feedback_text: params.feedbackText.trim(),
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function listPortalFeedback(): Promise<{
  rows: CertFeedbackRow[];
  tableMissing: boolean;
}> {
  const { data, error } = await certSupabase
    .from('cert_feedback')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1000);

  if (error) {
    const missing =
      error.code === '42P01' ||
      error.code === '42501' ||
      error.message?.includes('does not exist') ||
      error.message?.includes('schema cache') ||
      error.message?.includes('permission denied');
    if (missing) return { rows: [], tableMissing: true };
    throw new Error(error.message);
  }
  return { rows: (data ?? []) as CertFeedbackRow[], tableMissing: false };
}

export async function getTeamExistingFeedback(teamCode: string): Promise<string | null> {
  const clean = teamCode.trim().toUpperCase();
  if (!clean) return null;
  const { data, error } = await certSupabase
    .from('cert_feedback')
    .select('feedback_text')
    .eq('team_code', clean)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return (data as { feedback_text?: string }).feedback_text || null;
}
