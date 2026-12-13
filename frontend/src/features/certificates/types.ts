export type TemplateFieldKey =
  | 'recipientName'
  | 'publicId'
  | 'teamDisplay'
  | 'eventName'
  | 'issueDate'
  | 'category'
  | 'qrCode';

export type FieldAlign = 'left' | 'center' | 'right';

export interface TemplateField {
  id: string;
  key: TemplateFieldKey;
  label: string;
  enabled?: boolean;
  x: number; // normalized 0..1 from left
  y: number; // normalized 0..1 from top
  width: number; // normalized 0..1
  height: number; // normalized 0..1
  fontSize: number;
  color: string; // hex e.g. #111827
  align: FieldAlign;
}

export interface CertificateTemplate {
  id: string;
  event_id: string;
  category: string;
  version: number;
  name: string;
  mime_type: 'image/png' | 'image/jpeg' | 'application/pdf';
  storage_key: string;
  page_width: number;
  page_height: number;
  layout_json: TemplateField[];
  checksum: string;
  state: 'draft' | 'published' | 'archived';
  published_at: string | null;
  created_at: string;
}

export interface CertificateRuleConfig {
  requiredSessionIds: string[];
  requireTeamFormed: boolean;
  requireSubmission: boolean;
  requireGithubUrl: boolean;
}

export interface CertificateJobRow {
  id: string;
  event_id: string;
  entitlement_id: string;
  issuance_revision: number;
  rule_version: number;
  template_id: string;
  snapshot_json: Record<string, unknown>;
  status: 'queued' | 'processing' | 'succeeded' | 'failed' | 'cancelled';
  attempts: number;
  max_attempts: number;
  available_at: string;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface IssuedCertificateRow {
  id: string;
  event_id: string;
  entitlement_id: string;
  participant_id: string;
  category: string;
  revision: number;
  public_id: string;
  snapshot_json: {
    publicId: string;
    recipientName: string;
    rollNo?: string;
    category: string;
    eventName: string;
    teamName?: string;
    teamCode?: string;
    teamDisplay?: string;
    issueDate: string;
  };
  storage_key: string;
  status: 'issued' | 'revoked';
  issued_at: string;
  revoked_at: string | null;
  revocation_reason: string | null;
}

export interface MyCertificateItem {
  entitlementId: string;
  participantId?: string;
  recipientName?: string;
  rollNo?: string;
  memberRole?: string;
  category: string;
  eligible: boolean;
  eligibilityReasons: string[];
  latestJob: {
    id: string;
    status: 'queued' | 'processing' | 'succeeded' | 'failed' | 'cancelled';
    attempts: number;
    lastError: string | null;
  } | null;
  certificate: {
    id: string;
    publicId: string;
    status: 'issued' | 'revoked';
    issuedAt: string;
    revokedAt: string | null;
    revocationReason: string | null;
    storageKey: string;
    snapshot: IssuedCertificateRow['snapshot_json'];
  } | null;
}

export interface VerificationFieldSetting {
  key: 'publicId' | 'recipientName' | 'category' | 'teamDisplay' | 'issueDate' | 'eventName';
  label: string;
  visible: boolean;
  order: number;
}

export interface VerificationSettingsConfig {
  pageTitle: string;
  heading: string;
  subtitle: string;
  issuerName: string;
  logoUrl?: string;
  accentColor: string;
  validBadgeLabel: string;
  validMessage: string;
  revokedMessage: string;
  notFoundMessage: string;
  footerText: string;
  supportEmail: string;
  fields: VerificationFieldSetting[];
}

export interface VerifyCredentialResponse {
  ok: boolean;
  status: 'valid' | 'revoked' | 'not_found' | 'unavailable';
  publicId?: string;
  revokedAt?: string | null;
  revocationReason?: string | null;
  publicFields?: Record<string, string | null | undefined>;
  branding?: Partial<VerificationSettingsConfig>;
}
