-- Standalone Certificate Portal Schema for Dedicated Supabase Project
-- Run this once in your new Supabase SQL Editor (https://supabase.com/dashboard/project/onkjjbwsjsvhjzuzfuik/sql)

-- 1. Certificate Templates
CREATE TABLE IF NOT EXISTS public.cert_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT 'Prompt to Product — Participation',
  mime_type TEXT NOT NULL DEFAULT 'image/png',
  storage_path TEXT NOT NULL,
  layout_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Portal Release Settings (which teams are enabled to generate certificates)
CREATE TABLE IF NOT EXISTS public.cert_portal_settings (
  id TEXT PRIMARY KEY DEFAULT 'main',
  enabled_team_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
  active_template_id UUID REFERENCES public.cert_templates(id) ON DELETE SET NULL,
  issue_date TEXT NOT NULL DEFAULT 'Dec 16, 2026',
  event_name TEXT NOT NULL DEFAULT 'Prompt to Product',
  category TEXT NOT NULL DEFAULT 'Participation',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.cert_portal_settings (id, enabled_team_codes, issue_date, event_name, category)
VALUES ('main', '[]'::jsonb, 'Dec 16, 2026', 'Prompt to Product', 'Participation')
ON CONFLICT (id) DO NOTHING;

-- 3. Issued Credentials (for QR Verification at /verify?id=...)
CREATE TABLE IF NOT EXISTS public.cert_issued_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id TEXT UNIQUE NOT NULL,
  roll_no TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  team_code TEXT NOT NULL,
  team_name TEXT NOT NULL,
  dept TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Participation',
  issue_date TEXT NOT NULL DEFAULT 'Dec 16, 2026',
  event_name TEXT NOT NULL DEFAULT 'Prompt to Product',
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'revoked')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  revocation_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_cert_issued_roll ON public.cert_issued_credentials (roll_no);
CREATE INDEX IF NOT EXISTS idx_cert_issued_team ON public.cert_issued_credentials (team_code);

-- 3b. Participant / Team Mandatory Feedback
CREATE TABLE IF NOT EXISTS public.cert_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_code TEXT NOT NULL,
  team_name TEXT NOT NULL,
  roll_no TEXT NOT NULL DEFAULT '',
  participant_name TEXT NOT NULL DEFAULT '',
  feedback_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (team_code, roll_no)
);

-- 4. Explicit Schema & Table Grants + Row Level Security
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON TABLE public.cert_templates TO anon, authenticated;
GRANT ALL ON TABLE public.cert_templates TO authenticated, service_role;
GRANT SELECT ON TABLE public.cert_portal_settings TO anon, authenticated;
GRANT ALL ON TABLE public.cert_portal_settings TO authenticated, service_role;
GRANT SELECT ON TABLE public.cert_issued_credentials TO anon, authenticated;
GRANT ALL ON TABLE public.cert_issued_credentials TO authenticated, service_role;
GRANT SELECT ON TABLE public.cert_feedback TO anon, authenticated;
GRANT ALL ON TABLE public.cert_feedback TO authenticated, service_role;

ALTER TABLE public.cert_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cert_portal_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cert_issued_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cert_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read templates" ON public.cert_templates;
CREATE POLICY "Public read templates" ON public.cert_templates
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admin write templates" ON public.cert_templates;
CREATE POLICY "Admin write templates" ON public.cert_templates
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Public read portal settings" ON public.cert_portal_settings;
CREATE POLICY "Public read portal settings" ON public.cert_portal_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admin write portal settings" ON public.cert_portal_settings;
CREATE POLICY "Admin write portal settings" ON public.cert_portal_settings
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Public read issued credentials" ON public.cert_issued_credentials;
CREATE POLICY "Public read issued credentials" ON public.cert_issued_credentials
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admin update issued credentials" ON public.cert_issued_credentials;
CREATE POLICY "Admin update issued credentials" ON public.cert_issued_credentials
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Public read cert feedback" ON public.cert_feedback;
CREATE POLICY "Public read cert feedback" ON public.cert_feedback
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admin manage cert feedback" ON public.cert_feedback;
CREATE POLICY "Admin manage cert feedback" ON public.cert_feedback
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

-- 8. SECURITY DEFINER RPC: Submit participant/team feedback on certificate download
CREATE OR REPLACE FUNCTION public.cert_submit_feedback(
  p_team_code TEXT,
  p_team_name TEXT,
  p_roll_no TEXT,
  p_participant_name TEXT,
  p_feedback_text TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.cert_feedback%ROWTYPE;
BEGIN
  INSERT INTO public.cert_feedback (
    team_code, team_name, roll_no, participant_name, feedback_text
  )
  VALUES (
    upper(trim(p_team_code)),
    trim(p_team_name),
    upper(trim(COALESCE(p_roll_no, ''))),
    trim(COALESCE(p_participant_name, '')),
    trim(p_feedback_text)
  )
  ON CONFLICT (team_code, roll_no)
  DO UPDATE SET
    team_name = EXCLUDED.team_name,
    participant_name = EXCLUDED.participant_name,
    feedback_text = EXCLUDED.feedback_text,
    created_at = now()
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

GRANT EXECUTE ON FUNCTION public.cert_submit_feedback(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- 5. Storage Bucket Policies for cert-templates
INSERT INTO storage.buckets (id, name, public)
VALUES ('cert-templates', 'cert-templates', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read cert-templates" ON storage.objects;
CREATE POLICY "Public read cert-templates" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'cert-templates');

DROP POLICY IF EXISTS "Admin upload cert-templates" ON storage.objects;
CREATE POLICY "Admin upload cert-templates" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'cert-templates');

DROP POLICY IF EXISTS "Admin update cert-templates" ON storage.objects;
CREATE POLICY "Admin update cert-templates" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'cert-templates');

DROP POLICY IF EXISTS "Admin delete cert-templates" ON storage.objects;
CREATE POLICY "Admin delete cert-templates" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'cert-templates');

-- 6. SECURITY DEFINER RPC: Record generated credential idempotently (never overrides a revoked cert)
CREATE OR REPLACE FUNCTION public.cert_record_credential(
  p_public_id TEXT,
  p_roll_no TEXT,
  p_recipient_name TEXT,
  p_team_code TEXT,
  p_team_name TEXT,
  p_dept TEXT DEFAULT '',
  p_category TEXT DEFAULT 'Participation',
  p_issue_date TEXT DEFAULT 'Dec 16, 2026',
  p_event_name TEXT DEFAULT 'Prompt to Product'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.cert_issued_credentials%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.cert_issued_credentials WHERE public_id = p_public_id;
  IF FOUND THEN
    RETURN to_jsonb(v_row);
  END IF;

  INSERT INTO public.cert_issued_credentials (
    public_id, roll_no, recipient_name, team_code, team_name, dept, category, issue_date, event_name, status
  )
  VALUES (
    p_public_id, p_roll_no, p_recipient_name, p_team_code, p_team_name, COALESCE(p_dept, ''), p_category, p_issue_date, p_event_name, 'issued'
  )
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

GRANT EXECUTE ON FUNCTION public.cert_record_credential(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- 7. SECURITY DEFINER RPC: Public QR verification lookup
CREATE OR REPLACE FUNCTION public.cert_verify_credential(p_public_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.cert_issued_credentials%ROWTYPE;
BEGIN
  SELECT * INTO v_row
  FROM public.cert_issued_credentials
  WHERE upper(public_id) = upper(trim(p_public_id))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  RETURN jsonb_build_object(
    'status', CASE WHEN v_row.status = 'revoked' THEN 'revoked' ELSE 'valid' END,
    'public_id', v_row.public_id,
    'roll_no', v_row.roll_no,
    'recipient_name', v_row.recipient_name,
    'team_code', v_row.team_code,
    'team_name', v_row.team_name,
    'dept', v_row.dept,
    'category', v_row.category,
    'issue_date', v_row.issue_date,
    'event_name', v_row.event_name,
    'issued_at', v_row.issued_at,
    'revoked_at', v_row.revoked_at,
    'revocation_reason', v_row.revocation_reason
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.cert_verify_credential(TEXT) TO anon, authenticated;
