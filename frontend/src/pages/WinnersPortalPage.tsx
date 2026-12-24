import {
  Award,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderGit2,
  Home,
  Lock,
  LogOut,
  Medal,
  Presentation,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchWinnersPortalState,
  verifyWinnerMemberCredentials,
  type WinnerMemberInfo,
  type WinnerPodiumEntry,
  type WinnersPortalBundle,
} from '../services/winnersPortalService';

const WINNER_SESSION_KEY = 'ptp_winner_portal_session_v1';

interface SavedWinnerSession {
  teamCode: string;
  rollNo: string;
}

export function WinnersPortalPage() {
  const [bundle, setBundle] = useState<WinnersPortalBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [teamCode, setTeamCode] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeWinner, setActiveWinner] = useState<{
    entry: WinnerPodiumEntry;
    member: WinnerMemberInfo;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void fetchWinnersPortalState().then((res) => {
      if (!active) return;
      setBundle(res);
      if (res?.published) {
        try {
          const raw = window.localStorage.getItem(WINNER_SESSION_KEY);
          if (raw) {
            const saved = JSON.parse(raw) as SavedWinnerSession;
            const verified = verifyWinnerMemberCredentials(res, saved.teamCode, saved.rollNo);
            if (verified) setActiveWinner(verified);
          }
        } catch {
          // ignore storage error
        }
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleWinnerLogin = (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!bundle || !bundle.published) {
      setAuthError('Winners have not been published yet.');
      return;
    }
    const match = verifyWinnerMemberCredentials(bundle, teamCode, rollNo);
    if (!match) {
      setAuthError(
        'Access denied. Only members of the Official Top 3 Winning Teams (Vision-Quest, Hack Attackers, CODE STROM) can sign in here.',
      );
      return;
    }
    setActiveWinner(match);
    try {
      window.localStorage.setItem(
        WINNER_SESSION_KEY,
        JSON.stringify({ teamCode: match.entry.teamCode, rollNo: match.member.rollNo }),
      );
    } catch {
      // ignore storage error
    }
  };

  const handleWinnerLogout = () => {
    setActiveWinner(null);
    setTeamCode('');
    setRollNo('');
    try {
      window.localStorage.removeItem(WINNER_SESSION_KEY);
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
              <p className="text-[11px] text-[#888]">MLRITM IIC · Top 3 Podium &amp; Winner Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/certificates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2a2a] bg-[#111] px-3 py-1.5 text-xs font-medium text-[#ccc] hover:border-[#444] hover:text-white"
            >
              <Award className="h-3.5 w-3.5 text-emerald-400" />
              Certificates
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
        ) : !bundle?.published ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-[#262626] bg-[#0c0c0c] p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-bold text-white">Official Winners Not Announced Yet</h1>
            <p className="mt-2 text-sm text-[#999]">
              Final jury evaluation is complete and results will appear here as soon as the
              organizers publish them.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-[#e5e5e5]"
            >
              <Home className="h-3.5 w-3.5" />
              Back to Event Home
            </Link>
          </div>
        ) : (
          <>
            {/* Hero Title */}
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                Official Final Results · Prompt to Product
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Top 3 Winning Teams
              </h1>
              <p className="mt-2 text-sm text-[#999]">
                Verified by Organizing Committee &amp; Final Jury Panel · Winner-only portal below
              </p>
            </div>

            {/* Podium Cards */}
            <div className="grid gap-5 lg:grid-cols-3">
              {bundle.podium.map((item) => {
                const st = placeStyle(item.place);
                return (
                  <div
                    key={item.teamCode}
                    className={`flex flex-col justify-between rounded-2xl border p-5 ${st.border}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${st.badge}`}
                        >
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

                    <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                      {item.demoUrl && (
                        <a
                          href={item.demoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                        >
                          Live Demo
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {item.githubUrl && (
                        <a
                          href={item.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs font-medium text-[#ddd] hover:border-white/30"
                        >
                          <FolderGit2 className="h-3 w-3" />
                          GitHub
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Winner-Only Portal Login or Signed-In Winner View */}
            <section className="rounded-2xl border border-[#222] bg-[#0b0b0b] p-6 sm:p-8">
              {!activeWinner ? (
                <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Winner-Only Portal Access
                    </div>
                    <h3 className="mt-3 text-2xl font-bold text-white">
                      Winner Team Member Login
                    </h3>
                    <p className="mt-2 text-sm text-[#999]">
                      Restricted exclusively to members of the 3 Official Winning Teams (
                      <strong>Vision-Quest</strong>, <strong>Hack Attackers</strong>, and{' '}
                      <strong>CODE STROM</strong>). Sign in with your Team Code and Roll Number
                      to access your official Winner Pass, full submission archive, and certificate
                      portal.
                    </p>
                  </div>

                  <form
                    onSubmit={handleWinnerLogin}
                    className="space-y-4 rounded-xl border border-[#242424] bg-black/70 p-5"
                  >
                    <div>
                      <label className="block text-xs font-medium text-[#bbb]">
                        Winning Team Code
                      </label>
                      <input
                        type="text"
                        required
                        value={teamCode}
                        onChange={(e) => setTeamCode(e.target.value)}
                        placeholder="e.g. HS-7811"
                        className="mt-1.5 w-full rounded-lg border border-[#333] bg-[#0d0d0d] px-3.5 py-2.5 font-mono text-sm text-white uppercase placeholder:text-[#555] focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#bbb]">
                        Your Roll Number
                      </label>
                      <input
                        type="text"
                        required
                        value={rollNo}
                        onChange={(e) => setRollNo(e.target.value)}
                        placeholder="e.g. 247Y1A6602"
                        className="mt-1.5 w-full rounded-lg border border-[#333] bg-[#0d0d0d] px-3.5 py-2.5 font-mono text-sm text-white uppercase placeholder:text-[#555] focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    {authError && (
                      <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                        {authError}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-emerald-400 cursor-pointer"
                    >
                      Sign In as Winner Team Member
                    </button>
                  </form>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#222] pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                          {activeWinner.entry.badge} · {activeWinner.entry.label} (
                          {activeWinner.entry.score}/{activeWinner.entry.maxScore})
                        </p>
                        <h3 className="text-xl font-bold text-white">
                          Welcome, {activeWinner.member.name} ({activeWinner.member.rollNo})
                        </h3>
                        <p className="text-xs text-[#999]">
                          {activeWinner.entry.teamName} ({activeWinner.entry.teamCode}) ·{' '}
                          {activeWinner.member.role} · {activeWinner.member.branch}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/certificates?team=${encodeURIComponent(activeWinner.entry.teamCode)}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-black hover:bg-emerald-400"
                      >
                        <Award className="h-4 w-4" />
                        Download Certificate
                      </Link>
                      <button
                        type="button"
                        onClick={handleWinnerLogout}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#333] bg-black px-3 py-2 text-xs font-medium text-[#ccc] hover:border-[#666] hover:text-white cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-3 rounded-xl border border-[#222] bg-black/60 p-4">
                      <h4 className="flex items-center gap-2 text-sm font-bold text-white">
                        <FileText className="h-4 w-4 text-emerald-400" />
                        Verified Winning Submission
                      </h4>
                      <p className="text-sm font-semibold text-emerald-300">
                        {activeWinner.entry.projectTitle}
                      </p>
                      <p className="text-xs text-[#aaa]">{activeWinner.entry.problemStatement}</p>
                      <p className="text-xs text-[#888]">
                        <strong className="text-[#ccc]">Tech Stack:</strong>{' '}
                        {activeWinner.entry.technologies}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-2">
                        {activeWinner.entry.demoUrl && (
                          <a
                            href={activeWinner.entry.demoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-300"
                          >
                            Live Demo <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {activeWinner.entry.githubUrl && (
                          <a
                            href={activeWinner.entry.githubUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-[#333] bg-[#111] px-2.5 py-1.5 text-xs text-[#ddd]"
                          >
                            <FolderGit2 className="h-3 w-3" /> GitHub
                          </a>
                        )}
                        {activeWinner.entry.pptUrl && (
                          <a
                            href={activeWinner.entry.pptUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-[#333] bg-[#111] px-2.5 py-1.5 text-xs text-[#ddd]"
                          >
                            <Presentation className="h-3 w-3" /> PPT
                          </a>
                        )}
                        {activeWinner.entry.screenshotsUrl && (
                          <a
                            href={activeWinner.entry.screenshotsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-[#333] bg-[#111] px-2.5 py-1.5 text-xs text-[#ddd]"
                          >
                            Screenshots <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 rounded-xl border border-[#222] bg-black/60 p-4">
                      <h4 className="flex items-center gap-2 text-sm font-bold text-white">
                        <Users className="h-4 w-4 text-amber-400" />
                        Winning Team Roster ({activeWinner.entry.members.length} Members)
                      </h4>
                      <div className="divide-y divide-[#1a1a1a]">
                        {activeWinner.entry.members.map((m) => (
                          <div
                            key={m.rollNo}
                            className="flex items-center justify-between py-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-white">
                                {m.name}{' '}
                                <span className="ml-1 rounded bg-[#1d1d1d] px-1.5 py-0.5 text-[10px] text-[#bbb]">
                                  {m.role}
                                </span>
                              </p>
                              <p className="text-[11px] text-[#888]">
                                {m.branch} {m.section ? `(${m.section})` : ''} · {m.email}
                              </p>
                            </div>
                            <span className="font-mono text-[#ccc]">{m.rollNo}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
