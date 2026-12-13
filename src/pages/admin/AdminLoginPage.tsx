import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Button, Card, CardContent, Input } from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';

export function AdminLoginPage() {
  const { admin, signIn } = useAdminAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(
    isSupabaseConfigured ? 'satyanandthigulla@gmail.com' : 'admin@pixelhacks.dev',
  );
  const [password, setPassword] = useState(isSupabaseConfigured ? '' : 'pixelhacks2026');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (admin) {
    const redirectTo = (location.state as { from?: string } | null)?.from || '/admin/dashboard';
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await signIn(email, password);
      toast({
        title: `Welcome back, ${user.name}`,
        description: 'Signed in to PixelHacks Admin Console.',
        type: 'success',
      });
      const redirectTo = (location.state as { from?: string } | null)?.from || '/admin/dashboard';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      setError(msg);
      toast({ title: 'Authentication failed', description: msg, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-themed-shell relative flex min-h-screen items-center justify-center overflow-hidden bg-black px-4 py-12 text-white">
      <DotMatrixBackground />
      <ThemeToggle compact className="absolute right-6 top-6 z-10" />

      <div className="relative z-[2] w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#333] bg-[#111] text-sm font-bold text-white">
            HS
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-white">
            HackSphere Admin Login
          </h1>
          <p className="mt-1.5 text-sm text-[#888]">
            Sign in with your organizer credentials to manage the hackathon.
          </p>
        </div>

        <Card className="bg-[#121212]">
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="mb-1.5 block text-xs font-medium text-[#aaa]"
                >
                  Admin Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#666]" />
                  <Input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@pixelhacks.dev"
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block text-xs font-medium text-[#aaa]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#666]" />
                  <Input
                    id="admin-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="pl-9"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                <ShieldCheck className="h-4 w-4" />
                {submitting ? 'Signing in...' : 'Sign In to Admin Console'}
              </Button>
            </form>

            <div className="mt-5 rounded-xl border border-indigo-200/70 bg-indigo-50/70 p-3 text-xs text-indigo-800 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-200">
              {isSupabaseConfigured ? (
                <p>Connected to Supabase Auth (`VITE_SUPABASE_URL` detected).</p>
              ) : (
                <p>
                  <strong>Demo mode active:</strong> Supabase env vars are not set, so pre-filled
                  admin credentials sign you in locally using mock data.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          <Link to="/" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            ← Back to Public Event Page
          </Link>
        </p>
      </div>
    </div>
  );
}
