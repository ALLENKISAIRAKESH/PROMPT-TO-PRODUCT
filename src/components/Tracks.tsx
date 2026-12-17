import { useState } from 'react';
import { Bot, GraduationCap, HeartPulse, Landmark, Sprout, Truck } from 'lucide-react';
import {
  CardShuffleDeck,
  type ShuffleCardItem,
} from '@/components/ui/card-shuffle-deck';
import { TRACKS } from '../data/hackathonData';

const GOOGLE_COLORS = ['#4285F4', '#EA4335', '#FBBC05', '#34A853'] as const;

const GOOGLE_TRACK_STYLES = [
  { color: '#4285F4', Icon: Landmark },
  { color: '#EA4335', Icon: HeartPulse },
  { color: '#34A853', Icon: Sprout },
  { color: '#4285F4', Icon: Bot },
  { color: '#FBBC05', Icon: GraduationCap },
  { color: '#34A853', Icon: Truck },
] as const;

export function Tracks() {
  const [activeIndex, setActiveIndex] = useState(0);

  const domainCards: ShuffleCardItem[] = TRACKS.map((track, idx) => {
    const style = GOOGLE_TRACK_STYLES[idx % GOOGLE_TRACK_STYLES.length];
    const Icon = style.Icon;
    return {
      id: track.id,
      label: `${track.tag}: ${track.title}`,
      backgroundColor: '#050505',
      content: (
        <div
          className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#050505] p-5 text-white select-none"
          style={{
            background: `radial-gradient(circle at 85% 18%, ${style.color}26, transparent 58%), #050505`,
          }}
        >
          {/* Google 4-color top accent strip */}
          <div className="pointer-events-none absolute inset-x-0 top-0 grid h-1 grid-cols-4">
            {GOOGLE_COLORS.map((hex) => (
              <span key={hex} style={{ backgroundColor: hex }} />
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span
              className="rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-widest uppercase"
              style={{
                backgroundColor: `${style.color}18`,
                borderColor: `${style.color}55`,
                color: style.color,
              }}
            >
              {track.tag}
            </span>
            <span
              className="flex size-9 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: `${style.color}18`,
                borderColor: `${style.color}44`,
                color: style.color,
              }}
            >
              <Icon className="size-4.5" />
            </span>
          </div>

          <div>
            <h3 className="text-xl leading-tight font-bold tracking-tight text-white">
              {track.title}
            </h3>
            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#a1a1aa]">
              {track.description}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-3">
            <span className="text-[11px] font-medium text-[#71717a]">
              Challenges
            </span>
            <span
              className="inline-flex items-center gap-1 text-sm font-bold"
              style={{ color: style.color }}
            >
              {track.prize}
            </span>
          </div>
        </div>
      ),
    };
  });

  return (
    <section
      id="tracks"
      className="relative overflow-hidden border-b border-white/10 bg-[#000000] pt-10 pb-6 sm:pt-14 sm:pb-8 lg:pt-16 lg:pb-10"
      style={{
        backgroundColor: '#000000',
        backgroundImage:
          'linear-gradient(to right, rgba(255, 255, 255, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
        backgroundSize: '72px 72px',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(0,0,0,0.85)_100%)]"
      />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left: Section Text (hidden on mobile so only cards display) */}
          <div className="hidden text-left lg:col-span-5 lg:block">
            <div className="inline-flex items-center gap-2">
              <span className="flex items-center gap-1" aria-hidden="true">
                {GOOGLE_COLORS.map((hex) => (
                  <span
                    key={hex}
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
              <p className="font-mono text-xs font-semibold tracking-[0.24em] text-[#4285F4] uppercase">
                Hackathon Domains
              </p>
            </div>

            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Pick a problem space that matters
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#a1a1aa] sm:text-base">
              Click, drag, or flick the domain deck to explore each track. Build
              and ship a working AI-powered product with Google AI tools.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {TRACKS.map((track, idx) => {
                const style = GOOGLE_TRACK_STYLES[idx % GOOGLE_TRACK_STYLES.length];
                const isActive = idx === activeIndex;
                return (
                  <div
                    key={track.id}
                    className="flex items-center gap-2.5 rounded-lg border px-3 py-2 transition"
                    style={{
                      backgroundColor: isActive ? '#0a0a0a' : '#050505',
                      borderColor: isActive ? style.color : '#222222',
                    }}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: style.color }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {track.title}
                      </p>
                      <p className="text-[10px] font-mono text-[#71717a]">
                        {track.prize}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Domain Shuffle Deck */}
          <div className="flex flex-col items-center justify-center lg:col-span-7">
            <div className="mb-3 text-center lg:hidden">
              <p className="font-mono text-[11px] font-semibold tracking-[0.24em] text-[#4285F4] uppercase">
                Hackathon Domains
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
                Explore the Tracks
              </h2>
            </div>

            <CardShuffleDeck
              cards={domainCards}
              autoPlay={false}
              theme="dark"
              onActiveIndexChange={setActiveIndex}
              className="mx-auto"
            />
            <p className="mt-3 font-mono text-[11px] tracking-widest text-[#71717a] uppercase">
              Flick left/right or click card to shuffle ({activeIndex + 1}/{TRACKS.length})
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
