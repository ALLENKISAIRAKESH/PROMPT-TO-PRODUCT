import {
  Award,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Medal,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { UserWinnerSection } from '../components/dashboard/UserWinnerSection';
import {
  authenticateWinnerTeamLogin,
  fetchWinnersPortalState,
  type WinnerPodiumEntry,
  type WinnersPortalBundle,
} from '../services/winnersPortalService';

const WINNER_CRED_SESSION_KEY = 'ptp_winner_cred_session_v1';

interface SavedWinnerCredSession {
  loginId: string;
  teamCode: string;
}

export function WinnersPortalPage() {
  const [bundle, setBundle] = useState<WinnersPortalBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [loginInput, setLoginInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeWinner, setActiveWinner] = useState<WinnerPodiumEntry | null>(null);

  useEffect(() => {
    let active = true;
    void fetchWinnersPortalState().then((res) => {
      if (!active) return;
      setBundle(res);
      if (res) {
        try {
          const raw = window.localStorage.getItem(WINNER_CRED_SESSION_KEY);
          if (raw) {
            const saved = JSON.parse(raw) as SavedWinnerCredSession;
            const entry = res.podium.find(
              (p) => p.teamCode.toUpperCase() === saved.teamCode.toUpperCase(),
            );
            if (entry) setActiveWinner(entry);
          }
        } catch {
          // ignore
        }
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleWinnerLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      const match = await authenticateWinnerTeamLogin(loginInput, passwordInput);
      if (!match) {
        setAuthError(
          'Invalid winner login credentials. Only Official Top 3 Winning Teams with organizer-issued credentials can sign in.',
        );
        return;
      }
      setActiveWinner(match);
      try {
        window.localStorage.setItem(
          WINNER_CRED_SESSION_KEY,
          JSON.stringify({
            loginId: match.loginCredentials?.loginId || match.teamCode,
            teamCode: match.teamCode,
          }),
        );
      } catch {
        // ignore
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleWinnerLogout = () => {
    setActiveWinner(null);
    setLoginInput('');
    setPasswordInput('');
    try {
      window.localStorage.removeItem(WINNER_CRED_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const placeStyle = (place: 1 | 2 | 3) => {
    if (place === 1) {
      return {
        border: 'border-amber-400/60 bg-gradient-to-b from-amber-500/15 to-[#0b0b0b]',
        badge: 'bg-amber-400 text-black',
        icon: 'text-amber-400',
      };
    }
    if (place === 2) {
      return {
        border: 'border-slate-400/50 bg-gradient-to-b from-slate-400/10 to-[#0b0b0b]',
        badge: 'bg-slate-200 text-black',
        icon: 'text-slate-300',
      };
    }
    return {
      border: 'border-orange-400/50 bg-gradient-to-b from-orange-500/12 to-[#0b0b0b]',
      badge: 'bg-orange-400 text-black',
      icon: 'text-orange-400',
    };
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <header className="border-b border-[#1c1c1c] bg-black/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/ptp-logo.jpg"
              alt="Prompt to Product"
              className="h-9 w-9 rounded-lg border border-[#2a2a2a] object-cover"
            />
            <div>
              <p className="text-sm font-bold tracking-tight text-white">
                Prompt to Product — Official Winners
              </p>
              <p className="text-[11px] text-[#888]">
                MLRITM IIC · Top 3 Winners &amp; Winner Certificate Portal
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/certificates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2a2a] bg-[#111] px-3 py-1.5 text-xs font-medium text-[#ccc] hover:border-[#444] hover:text-white"
            >
              <Award className="h-3.5 w-3.5 text-emerald-400" />
              Participation Certs
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2a2a] bg-[#111] px-3 py-1.5 text-xs font-medium text-[#ccc] hover:border-[#444] hover:text-white"
            >
              <Home className="h-3.5 w-3.5" />
              Home
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
        {loading ? (
          <div className="rounded-2xl border border-[#222] bg-[#0b0b0b] p-12 text-center text-sm text-[#888]">
            Loading Official Winners Portal...
          </div>
        ) : !bundle?.published && !activeWinner ? (
          <div className="mx-auto max-w-xl space-y-6">
            <div className="rounded-2xl border border-[#262626] bg-[#0c0c0c] p-8 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400">
                <Lock className="h-5 w-5" />
              </div>
              <h1 className="text-xl font-bold text-white">Official Winners Not Announced Yet</h1>
              <p className="mt-2 text-sm text-[#999]">
                Final jury evaluation is complete and results will appear here once published by
                the organizers.
              </p>
            </div>

            {/* Winner Credentials Login (available directly even before public podium banner) */}
            <form
              onSubmit={handleWinnerLogin}
              className="space-y-4 rounded-2xl border border-[#242424] bg-[#0b0b0b] p-6"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <KeyRound className="h-4 w-4 text-amber-400" />
                Winner Team Portal Sign In
              </div>
              <div>
                <label className="block text-xs font-medium text-[#bbb]">
                  Winner Login ID or Team Code
                </label>
                <input
                  type="text"
                  required
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  placeholder="e.g. winner.visionquest@ptp2026.in or HS-7811"
                  className="mt-1.5 w-full rounded-lg border border-[#333] bg-[#0d0d0d] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-[#555] focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#bbb]">Winner Password</label>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter winner login password"
                  className="mt-1.5 w-full rounded-lg border border-[#333] bg-[#0d0d0d] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-[#555] focus:border-amber-400 focus:outline-none"
                />
              </div>
              {authError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-300 cursor-pointer"
              >
                {submitting ? 'Signing In...' : 'Sign In to Winner Portal'}
              </button>
            </form>
          </div>
        ) : activeWinner ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#222] bg-[#0b0b0b] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-[#ccc]">
                <Trophy className="h-4 w-4 text-amber-400" />
                Signed in as Winner Team:{' '}
                <strong className="text-white">
                  {activeWinner.teamName} ({activeWinner.teamCode})
                </strong>
              </div>
              <button
                type="button"
                onClick={handleWinnerLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#333] bg-black px-3 py-1.5 text-xs font-medium text-[#ccc] hover:border-[#666] hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
            <UserWinnerSection winnerEntry={activeWinner} />
          </div>
        ) : (
          <>
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                Official Final Results · Prompt to Product
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Top 3 Winning Teams
              </h1>
              <p className="mt-2 text-sm text-[#999]">
                Verified by Organizing Committee &amp; Final Jury Panel
              </p>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              {bundle?.podium.map((item) => {
                const st = placeStyle(item.place);
                return (
                  <div
                    key={item.teamCode}
                    className={`flex flex-col justify-between rounded-2xl border p-5 ${st.border}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${st.badge}`}>
                          {item.badge}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/50 px-2 py-0.5 font-mono text-xs text-[#ddd]">
                          <Medal className={`h-3.5 w-3.5 ${st.icon}`} />
                          {item.score}/{item.maxScore}
                        </span>
                      </div>

                      <h2 className="mt-4 text-xl font-bold text-white">{item.teamName}</h2>
                      <p className="mt-0.5 font-mono text-xs text-[#999]">
                        {item.teamCode} · Room {item.room}
                      </p>

                      <div className="mt-4 rounded-xl border border-white/10 bg-black/40 p-3">
                        <p className="text-xs font-semibold text-emerald-300">{item.projectTitle}</p>
                        <p className="mt-1 text-xs leading-relaxed text-[#aaa]">
                          {item.problemStatement}
                        </p>
                      </div>

                      <div className="mt-4">
                        <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#888]">
                          <Users className="h-3 w-3" /> Team ({item.members.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {item.members.map((m) => (
                            <span
                              key={m.rollNo}
                              className="rounded-md border border-white/10 bg-black/50 px-2 py-0.5 text-[11px] text-[#ddd]"
                            >
                              {m.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <section className="rounded-2xl border border-[#222] bg-[#0b0b0b] p-6 sm:p-8">
              <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Winner-Only Portal Access
                  </div>
                  <h3 className="mt-3 text-2xl font-bold text-white">Winner Team Sign In</h3>
                  <p className="mt-2 text-sm text-[#999]">
                    Sign in using your organizer-issued <strong>Winner Login ID</strong> (or Team
                    Code) and <strong>Winner Password</strong> to download your team&apos;s Winner
                    Certificates.
                  </p>
                </div>

                <form
                  onSubmit={handleWinnerLogin}
                  className="space-y-4 rounded-xl border border-[#242424] bg-black/70 p-5"
                >
                  <div>
                    <label className="block text-xs font-medium text-[#bbb]">
                      Winner Login ID or Team Code
                    </label>
                    <input
                      type="text"
                      required
                      value={loginInput}
                      onChange={(e) => setLoginInput(e.target.value)}
                      placeholder="e.g. winner.visionquest@ptp2026.in or HS-7811"
                      className="mt-1.5 w-full rounded-lg border border-[#333] bg-[#0d0d0d] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-[#555] focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#bbb]">
                      Winner Password
                    </label>
                    <input
                      type="password"
                      required
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Enter winner login password"
                      className="mt-1.5 w-full rounded-lg border border-[#333] bg-[#0d0d0d] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-[#555] focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  {authError && (
                    <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-300 cursor-pointer"
                  >
                    {submitting ? 'Signing In...' : 'Sign In to Download Winner Certificates'}
                  </button>
                </form>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
