import {
  Award,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Medal,
  Trophy,
  Users,
  Video,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ConfirmDialog } from '../../components/ui/dialog';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { certSupabase } from '../../lib/certSupabase';
import { formatDateTime } from '../../lib/utils';
import { evaluationService } from '../../services/evaluationService';
import { winnersService } from '../../services/winnersService';
import type { LeaderboardRow, WinnersState } from '../../types/admin';

export function WinnersPage() {
  const { toast } = useToast();
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [winners, setWinners] = useState<WinnersState>(() => winnersService.getWinners());
  const [tracks, setTracks] = useState<string[]>(() => winnersService.getUniqueTracks());
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [certSession, setCertSession] = useState<Session | null>(null);
  const [certEmail, setCertEmail] = useState('admin@ptp2026.in');
  const [certPassword, setCertPassword] = useState('');
  const [certSigningIn, setCertSigningIn] = useState(false);
  const [certAuthError, setCertAuthError] = useState<string | null>(null);

  const reload = () => {
    setLeaderboard(evaluationService.getLeaderboard());
    setWinners(winnersService.getWinners());
    setTracks(winnersService.getUniqueTracks());
  };

  useEffect(() => {
    reload();
    return winnersService.subscribe(reload);
  }, []);

  useEffect(() => {
    certSupabase.auth.getSession().then(({ data }) => {
      setCertSession(data.session);
    });
    const {
      data: { subscription },
    } = certSupabase.auth.onAuthStateChange((_ev, s) => {
      setCertSession(s);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleCertSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setCertSigningIn(true);
    setCertAuthError(null);
    const { error } = await certSupabase.auth.signInWithPassword({
      email: certEmail.trim(),
      password: certPassword,
    });
    setCertSigningIn(false);
    if (error) {
      setCertAuthError(error.message);
    } else {
      setCertPassword('');
      toast({ title: 'Winners Cloud connected', type: 'success' });
    }
  };

  const findRow = (teamId: string | null) =>
    teamId ? leaderboard.find((r) => r.team.id === teamId) ?? null : null;

  const podium = [
    {
      key: 'first_team_id' as const,
      label: '1st Place — Grand Winner',
      badge: '1st Place',
      ring: 'border-amber-400/70 bg-gradient-to-br from-amber-50/70 to-white dark:from-amber-500/10 dark:to-slate-900',
      iconColor: 'text-amber-500',
    },
    {
      key: 'second_team_id' as const,
      label: '2nd Place — Runner Up',
      badge: '2nd Place',
      ring: 'border-slate-300 bg-gradient-to-br from-slate-100/70 to-white dark:border-slate-700 dark:from-slate-800/60 dark:to-slate-900',
      iconColor: 'text-slate-400',
    },
    {
      key: 'third_team_id' as const,
      label: '3rd Place — Second Runner Up',
      badge: '3rd Place',
      ring: 'border-orange-300/70 bg-gradient-to-br from-orange-50/70 to-white dark:border-orange-500/30 dark:from-orange-500/10 dark:to-slate-900',
      iconColor: 'text-orange-500',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Status + Publish Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Official Winners & Results Showcase
                </h3>
                <Badge variant={winners.published ? 'success' : 'warning'}>
                  {winners.published ? 'Published to User Side' : 'Draft (Hidden)'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {winners.published && winners.published_at
                  ? `Published on ${formatDateTime(winners.published_at)}`
                  : 'Select winners from the leaderboard below, then publish results when ready.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/winners"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Winner Portal (/winners)
            </a>
            {winners.published ? (
              <Button
                variant="outline"
                disabled={publishing}
                onClick={async () => {
                  setPublishing(true);
                  const res = await winnersService.publishResults(false);
                  setPublishing(false);
                  toast({
                    title: res.synced ? 'Results unpublished' : 'Unpublished locally (Cloud sign-in needed)',
                    description: res.synced
                      ? 'Winners are hidden from the public portal again.'
                      : res.error,
                    type: res.synced ? 'info' : 'warning',
                  });
                }}
              >
                Unpublish Results
              </Button>
            ) : (
              <Button
                variant="success"
                disabled={publishing}
                onClick={() => setConfirmPublish(true)}
              >
                <Globe className="h-4 w-4" />
                {publishing ? 'Publishing...' : 'Publish Results'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Free-Quota Cloud Connection Bar (for public /winners showcase & winner-only portal) */}
      {!certSession && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-2.5 text-xs text-amber-200">
              <KeyRound className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Sign in to your <strong>Winners &amp; Certificates Cloud</strong> (
                <code>onkjjbwsjsvhjzuzfuik</code>) so Publish / Edit syncs live to{' '}
                <code>/winners</code> without touching your main quota.
              </span>
            </div>
            <form onSubmit={handleCertSignIn} className="flex flex-wrap items-center gap-2">
              <Input
                type="email"
                value={certEmail}
                onChange={(e) => setCertEmail(e.target.value)}
                placeholder="admin@ptp2026.in"
                className="h-8 w-44 text-xs"
                required
              />
              <Input
                type="password"
                value={certPassword}
                onChange={(e) => setCertPassword(e.target.value)}
                placeholder="Cloud password"
                className="h-8 w-36 text-xs"
                required
              />
              <Button type="submit" size="sm" disabled={certSigningIn}>
                {certSigningIn ? 'Connecting...' : 'Connect'}
              </Button>
              {certAuthError && <span className="text-xs text-rose-400">{certAuthError}</span>}
            </form>
          </CardContent>
        </Card>
      )}

      {/* Overall Podium Selection + Showcase Cards */}
      <div className="grid gap-5 lg:grid-cols-3">
        {podium.map((slot) => {
          const selectedId = winners.overall[slot.key];
          const row = findRow(selectedId);
          return (
            <Card key={slot.key} className={`border-2 ${slot.ring}`}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Badge variant="indigo">{slot.badge}</Badge>
                  <Medal className={`h-5 w-5 ${slot.iconColor}`} />
                </div>
                <CardTitle className="pt-2">{slot.label}</CardTitle>
                <CardDescription>Pick from evaluated teams</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select
                  value={selectedId ?? ''}
                  onChange={(e) => {
                    winnersService.setOverallWinner(slot.key, e.target.value || null);
                    toast({ title: 'Winner slot updated', type: 'info' });
                  }}
                >
                  <option value="">Select team...</option>
                  {leaderboard.map((item, idx) => (
                    <option key={item.team.id} value={item.team.id}>
                      #{idx + 1} {item.team.name} ({item.average_score} pts)
                    </option>
                  ))}
                </Select>

                {row ? (
                  <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {row.team.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.submission?.project_title ?? 'Project pending'} • Score:{' '}
                          <strong>{row.average_score}</strong>
                        </p>
                      </div>
                      <Badge variant="outline">{row.team.code}</Badge>
                    </div>

                    <div>
                      <p className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <Users className="h-3 w-3" /> Members ({row.team.member_count})
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {row.team.members.map((m) => (
                          <span
                            key={m.id}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {m.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    {row.submission && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <a
                          href={row.submission.github_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                          Repo
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <a
                          href={row.submission.video_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
                        >
                          <Video className="h-3.5 w-3.5" />
                          Demo Video
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No team assigned to this rank yet.</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Optional Per-Track Winners */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="h-4 w-4 text-indigo-500" />
            Per-Track Winners (Optional)
          </CardTitle>
          <CardDescription>
            Recognize the top team within each problem statement domain
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {tracks.map((track) => {
            const selectedTeamId = winners.track_winners[track] ?? '';
            const selectedRow = findRow(selectedTeamId || null);
            return (
              <div
                key={track}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {track}
                  </span>
                  {selectedRow && (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      {selectedRow.team.name}
                    </Badge>
                  )}
                </div>
                <Select
                  value={selectedTeamId}
                  onChange={(e) => {
                    winnersService.setTrackWinner(track, e.target.value || null);
                    toast({ title: `${track} winner updated`, type: 'info' });
                  }}
                >
                  <option value="">No track winner selected</option>
                  {leaderboard.map((item) => (
                    <option key={item.team.id} value={item.team.id}>
                      {item.team.name} ({item.team.problem_statement?.domain ?? 'No track'}) —{' '}
                      {item.average_score} pts
                    </option>
                  ))}
                </Select>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmPublish}
        onClose={() => setConfirmPublish(false)}
        onConfirm={async () => {
          setConfirmPublish(false);
          setPublishing(true);
          const res = await winnersService.publishResults(true);
          setPublishing(false);
          toast({
            title: res.synced ? 'Official Winners Published!' : 'Published locally — Cloud sign-in required',
            description: res.synced
              ? 'Top 3 Winners are now live on /winners and the public Landing Page.'
              : res.error,
            type: res.synced ? 'success' : 'warning',
          });
        }}
        title="Publish Official Winners?"
        description="Making results public will immediately reveal the 1st, 2nd, and 3rd place winners on the public portal and unlock Winner-Only access for the 3 winning teams."
        confirmLabel="Publish Results"
        variant="primary"
      />
    </div>
  );
}
