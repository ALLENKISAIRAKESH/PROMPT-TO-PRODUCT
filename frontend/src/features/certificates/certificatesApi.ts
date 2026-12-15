import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { DEFAULT_EVENT_ID } from '../qr-attendance/attendanceUtils';
import type {
  CertificateJobRow,
  CertificateRuleConfig,
  CertificateTemplate,
  IssuedCertificateRow,
  MyCertificateItem,
  TemplateField,
  VerificationSettingsConfig,
  VerifyCredentialResponse,
} from './types';

export const DEFAULT_TEMPLATE_FIELDS: TemplateField[] = [
  {
    id: 'f-name',
    key: 'recipientName',
    label: 'Recipient Name',
    enabled: true,
    x: 0.15,
    y: 0.42,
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
    enabled: true,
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
    enabled: true,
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
    enabled: true,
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
    x: 0.08,
    y: 0.84,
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
    x: 0.08,
    y: 0.78,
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
    x: 0.8,
    y: 0.72,
    width: 0.13,
    height: 0.18,
    fontSize: 10,
    color: '#000000',
    align: 'center',
  },
];

export async function validateTemplateFile(file: File): Promise<{
  ok: true;
  mimeType: 'image/png' | 'image/jpeg' | 'application/pdf';
  bytes: Uint8Array;
} | { ok: false; error: string }> {
  const maxBytes = 10 * 1024 * 1024;
  if (file.size === 0 || file.size > maxBytes) {
    return { ok: false, error: 'Template file must be between 1 byte and 10 MB.' };
  }

  const buf = new Uint8Array(await file.arrayBuffer());
  const isPng =
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47;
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

  return {
    ok: false,
    error: 'Unsupported file format. Only PNG, JPEG, or single-page PDF files are allowed.',
  };
}

export const certificatesApi = {
  isConfigured(): boolean {
    return Boolean(isSupabaseConfigured && supabase);
  },

  async uploadAndPublishTemplate(params: {
    file: File;
    category: string;
    name: string;
    layout: TemplateField[];
    pageWidth: number;
    pageHeight: number;
    eventId?: string;
  }): Promise<{ ok: true; template: CertificateTemplate } | { ok: false; error: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, error: 'Supabase is not configured.' };
    }

    const validated = await validateTemplateFile(params.file);
    if (!validated.ok) return validated;

    const ext =
      validated.mimeType === 'application/pdf'
        ? 'pdf'
        : validated.mimeType === 'image/png'
          ? 'png'
          : 'jpg';
    const eventId = params.eventId ?? DEFAULT_EVENT_ID;
    const storageKey = `${eventId}/${params.category}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('ptp-certificate-templates')
      .upload(storageKey, validated.bytes, {
        contentType: validated.mimeType,
        upsert: false,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message };
    }

    const hashBuf = await crypto.subtle.digest('SHA-256', validated.bytes.slice().buffer);
    const checksum = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const { data, error } = await supabase.rpc('ptp_publish_template', {
      p_event_id: eventId,
      p_category: params.category,
      p_name: params.name,
      p_mime_type: validated.mimeType,
      p_storage_key: storageKey,
      p_page_width: params.pageWidth,
      p_page_height: params.pageHeight,
      p_layout_json: params.layout,
      p_checksum: checksum,
    });

    if (error) return { ok: false, error: error.message };
    const res = data as { ok: boolean; template?: CertificateTemplate; error?: string };
    if (!res.ok || !res.template) return { ok: false, error: res.error ?? 'Failed to publish template.' };
    return { ok: true, template: res.template };
  },

  async listTemplates(eventId = DEFAULT_EVENT_ID): Promise<CertificateTemplate[]> {
    if (!isSupabaseConfigured || !supabase) return [];
    const { data, error } = await supabase
      .from('ptp_certificate_templates')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', { ascending: false });
    if (error || !data) return [];
    return data as CertificateTemplate[];
  },

  async downloadTemplateBytes(storageKey: string): Promise<Uint8Array | null> {
    if (!isSupabaseConfigured || !supabase || !storageKey) return null;
    const { data, error } = await supabase.storage
      .from('ptp-certificate-templates')
      .download(storageKey);
    if (error || !data) return null;
    return new Uint8Array(await data.arrayBuffer());
  },

  async getLatestReleaseRule(
    category = 'participation',
    eventId = DEFAULT_EVENT_ID,
  ): Promise<{ id: string; is_released: boolean; version: number } | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const { data, error } = await supabase
      .from('ptp_certificate_rules')
      .select('id, is_released, version')
      .eq('event_id', eventId)
      .eq('category', category)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    return data as { id: string; is_released: boolean; version: number };
  },

  async setCertificatesReleaseState(
    isReleased: boolean,
    category = 'participation',
    eventId = DEFAULT_EVENT_ID,
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured.' };
    const latest = await this.getLatestReleaseRule(category, eventId);
    if (!latest) {
      return {
        ok: false,
        error: 'No certificate release rule found yet. Save Rules & Evaluate Eligibility first.',
      };
    }
    const { error } = await supabase
      .from('ptp_certificate_rules')
      .update({ is_released: isReleased })
      .eq('id', latest.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async publishRulesAndRelease(params: {
    category: string;
    templateId: string;
    ruleConfig: CertificateRuleConfig;
    isReleased: boolean;
    enqueueNow: boolean;
    eventId?: string;
  }): Promise<
    { ok: true; eligibleCount: number; enqueuedCount: number } | { ok: false; error: string }
  > {
    if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data, error } = await supabase.rpc('ptp_publish_rules_and_release', {
      p_event_id: params.eventId ?? DEFAULT_EVENT_ID,
      p_category: params.category,
      p_template_id: params.templateId,
      p_rule_json: params.ruleConfig,
      p_is_released: params.isReleased,
      p_enqueue_now: params.enqueueNow,
    });
    if (error) return { ok: false, error: error.message };
    const res = data as {
      ok: boolean;
      eligibleCount?: number;
      enqueuedCount?: number;
      error?: string;
    };
    if (!res.ok) return { ok: false, error: res.error ?? 'Failed to publish rules.' };
    return {
      ok: true,
      eligibleCount: res.eligibleCount ?? 0,
      enqueuedCount: res.enqueuedCount ?? 0,
    };
  },

  async listJobs(eventId = DEFAULT_EVENT_ID): Promise<CertificateJobRow[]> {
    if (!isSupabaseConfigured || !supabase) return [];
    const { data, error } = await supabase
      .from('ptp_certificate_jobs')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error || !data) return [];
    return data as CertificateJobRow[];
  },

  async retryJob(jobId: string): Promise<{ ok: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data, error } = await supabase.rpc('ptp_retry_certificate_job', { p_job_id: jobId });
    if (error) return { ok: false, error: error.message };
    return data as { ok: boolean; error?: string };
  },

  async reconcileJobs(
    eventId = DEFAULT_EVENT_ID,
  ): Promise<{ ok: boolean; enqueuedCount?: number; flaggedForReview?: number; error?: string }> {
    if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data, error } = await supabase.rpc('ptp_reconcile_certificate_jobs', {
      p_event_id: eventId,
    });
    if (error) return { ok: false, error: error.message };
    return data as { ok: boolean; enqueuedCount?: number; flaggedForReview?: number; error?: string };
  },

  async listCertificates(eventId = DEFAULT_EVENT_ID): Promise<IssuedCertificateRow[]> {
    if (!isSupabaseConfigured || !supabase) return [];
    const { data, error } = await supabase
      .from('ptp_certificates')
      .select('*')
      .eq('event_id', eventId)
      .order('issued_at', { ascending: false })
      .limit(300);
    if (error || !data) return [];
    return data as IssuedCertificateRow[];
  },

  async revokeOrReissue(params: {
    certificateId: string;
    action: 'revoke' | 'reissue';
    reason: string;
    eventId?: string;
  }): Promise<{ ok: boolean; error?: string; newPublicId?: string }> {
    if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data, error } = await supabase.rpc('ptp_revoke_or_reissue_certificate', {
      p_certificate_id: params.certificateId,
      p_action: params.action,
      p_reason: params.reason,
      p_event_id: params.eventId ?? DEFAULT_EVENT_ID,
    });
    if (error) return { ok: false, error: error.message };
    return data as { ok: boolean; error?: string; newPublicId?: string };
  },

  async getMyCertificates(
    eventId = DEFAULT_EVENT_ID,
  ): Promise<{ ok: true; items: MyCertificateItem[] } | { ok: false; error: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, error: 'Supabase is not configured.' };
    }
    const { data, error } = await supabase.rpc('ptp_get_my_certificates', {
      p_event_id: eventId,
    });
    if (error) return { ok: false, error: error.message };
    return data as { ok: true; items: MyCertificateItem[] } | { ok: false; error: string };
  },

  async getMyTeamCertificates(
    eventId = DEFAULT_EVENT_ID,
  ): Promise<
    | { ok: true; isPublished: boolean; hasSubmitted: boolean; items: MyCertificateItem[] }
    | { ok: false; error: string }
  > {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, error: 'Supabase is not configured.' };
    }
    const { data, error } = await supabase.rpc('ptp_get_my_team_certificates', {
      p_event_id: eventId,
    });
    if (error) {
      if (error.message.includes('schema cache') || error.message.includes('ptp_get_my_team_certificates')) {
        const fallback = await this.getMyCertificates(eventId);
        if (!fallback.ok) return fallback;
        return {
          ok: true,
          isPublished: fallback.items.length > 0,
          hasSubmitted: true,
          items: fallback.items,
        };
      }
      return { ok: false, error: error.message };
    }
    return data as
      | { ok: true; isPublished: boolean; hasSubmitted: boolean; items: MyCertificateItem[] }
      | { ok: false; error: string };
  },

  async getSignedCertificateDownloadUrl(storageKey: string): Promise<string | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const { data, error } = await supabase.storage
      .from('ptp-certificates')
      .createSignedUrl(storageKey, 60);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  },

  async getVerificationSettings(
    eventId = DEFAULT_EVENT_ID,
  ): Promise<{ version: number; config: VerificationSettingsConfig } | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const { data, error } = await supabase
      .from('ptp_verification_settings')
      .select('version, published_config')
      .eq('event_id', eventId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      version: Number(data.version),
      config: data.published_config as VerificationSettingsConfig,
    };
  },

  async publishVerificationSettings(params: {
    expectedVersion: number;
    config: VerificationSettingsConfig;
    eventId?: string;
  }): Promise<{ ok: boolean; error?: string; version?: number }> {
    if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data, error } = await supabase.rpc('ptp_publish_verification_settings', {
      p_event_id: params.eventId ?? DEFAULT_EVENT_ID,
      p_expected_version: params.expectedVersion,
      p_config: params.config,
    });
    if (error) return { ok: false, error: error.message };
    const res = data as { ok: boolean; error?: string; settings?: { version: number } };
    return { ok: res.ok, error: res.error, version: res.settings?.version };
  },

  async verifyCredential(publicId: string): Promise<VerifyCredentialResponse> {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, status: 'unavailable' };
    }
    const { data, error } = await supabase.rpc('ptp_verify_credential', {
      p_public_id: publicId,
    });
    if (error || !data) {
      return { ok: false, status: 'unavailable' };
    }
    return data as VerifyCredentialResponse;
  },
};
