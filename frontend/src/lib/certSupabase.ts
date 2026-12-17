import { createClient } from '@supabase/supabase-js';

export const CERT_SUPABASE_URL =
  import.meta.env.VITE_CERT_SUPABASE_URL || 'https://onkjjbwsjsvhjzuzfuik.supabase.co';

export const CERT_SUPABASE_ANON_KEY =
  import.meta.env.VITE_CERT_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9ua2pqYndzanN2aGp6dXpmdWlrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0NDY4NzMsImV4cCI6MjExMzAyMjg3M30.MifivJxWqXUadU3bGsZi7GEzi7zdz0glA6b4Q52WtJY';

export const certSupabase = createClient(CERT_SUPABASE_URL, CERT_SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: 'ptp-cert-portal-auth',
  },
});
