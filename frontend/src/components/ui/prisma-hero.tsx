import { motion, useInView } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useRef } from 'react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { useTheme } from '@/context/ThemeContext';

/* ---------------- WordsPullUp ---------------- */
interface WordsPullUpProps {
  text: string;
  className?: string;
  showAsterisk?: boolean;
  style?: React.CSSProperties;
}

export const WordsPullUp = ({
  text,
  className = '',
  showAsterisk = false,
  style,
}: WordsPullUpProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const words = text.split(' ');

  return (
    <div ref={ref} className={`inline-flex flex-wrap ${className}`} style={style}>
      {words.map((word, i) => {
        const isLast = i === words.length - 1;
        return (
          <motion.span
            key={i}
            initial={{ y: 20, opacity: 0 }}
            animate={isInView ? { y: 0, opacity: 1 } : {}}
            transition={{ duration: 0.6, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="relative inline-block"
            style={{ marginRight: isLast ? 0 : '0.25em' }}
          >
            {word}
            {showAsterisk && isLast && (
              <span className="absolute -right-[0.3em] top-[0.65em] text-[0.31em]">*</span>
            )}
          </motion.span>
        );
      })}
    </div>
  );
};

/* ---------------- WordsPullUpMultiStyle ---------------- */
interface Segment {
  text: string;
  className?: string;
}

interface WordsPullUpMultiStyleProps {
  segments: Segment[];
  className?: string;
  style?: React.CSSProperties;
}

export const WordsPullUpMultiStyle = ({
  segments,
  className = '',
  style,
}: WordsPullUpMultiStyleProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });

  const words: { word: string; className?: string }[] = [];
  segments.forEach((seg) => {
    seg.text.split(' ').forEach((w) => {
      if (w) words.push({ word: w, className: seg.className });
    });
  });

  return (
    <div ref={ref} className={`inline-flex flex-wrap justify-center ${className}`} style={style}>
      {words.map((w, i) => (
        <motion.span
          key={i}
          initial={{ y: 20, opacity: 0 }}
          animate={isInView ? { y: 0, opacity: 1 } : {}}
          transition={{ duration: 0.6, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
          className={`inline-block ${w.className ?? ''}`}
          style={{ marginRight: '0.25em' }}
        >
          {w.word}
        </motion.span>
      ))}
    </div>
  );
};

/* ---------------- Hero ---------------- */
const DEFAULT_NAV_ITEMS = ['Our story', 'Collective', 'Workshops', 'Programs', 'Inquiries'];
const DEFAULT_VIDEO_SRC =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260405_170732_8a9ccda6-5cff-4628-b164-059c500a2b41.mp4';

export interface PrismaHeroStat {
  label: string;
  value: string;
}

export interface PrismaHeroProps {
  title?: string;
  eyebrow?: string;
  description?: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  topBadge?: ReactNode;
  navItems?: string[];
  showNav?: boolean;
  videoSrc?: string;
  stats?: PrismaHeroStat[];
}

const PrismaHero = ({
  title = 'Prisma',
  eyebrow,
  description = 'Prisma is a worldwide network of visual artists, filmmakers and storytellers bound not by place, status or labels but by passion and hunger to unlock potential through our unique perspectives.',
  ctaLabel = 'Join the lab',
  onCtaClick,
  secondaryCtaLabel,
  secondaryCtaHref = '#tracks',
  topBadge,
  navItems = DEFAULT_NAV_ITEMS,
  showNav = true,
  videoSrc = DEFAULT_VIDEO_SRC,
  stats,
}: PrismaHeroProps) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <section className="w-full border-b border-[#222] bg-black px-3 pt-3 pb-8 sm:px-4 sm:pt-4">
      <div
        className={`relative min-h-[calc(100vh-2rem)] w-full overflow-hidden rounded-2xl border border-[#222] md:rounded-[2rem] ${
          isLight ? 'bg-emerald-50/60' : 'bg-[#0a0a0a]'
        }`}
      >
        {/* Background video */}
        <video
          autoPlay
          loop
          muted
          playsInline
          className={`absolute inset-0 h-full w-full object-cover grayscale ${
            isLight ? 'opacity-10' : 'opacity-45'
          }`}
          src={videoSrc}
        />

        {/* Subtle WebGL dot-matrix texture matching the login/register theme */}
        <div
          className={`pointer-events-none absolute inset-0 ${
            isLight ? 'opacity-85' : 'opacity-45'
          }`}
        >
          <DotMatrixBackground />
        </div>

        {/* Noise overlay */}
        <div className="noise-overlay pointer-events-none absolute inset-0 opacity-45 mix-blend-overlay" />

        {/* Gradient overlay */}
        <div
          className={`pointer-events-none absolute inset-0 ${
            isLight
              ? 'bg-gradient-to-b from-white/85 via-emerald-50/40 to-white/95'
              : 'bg-gradient-to-b from-black/75 via-black/30 to-black'
          }`}
        />

        {/* Top notch bar */}
        {(topBadge || showNav) && (
          <nav className="absolute left-1/2 top-0 z-20 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2">
            <div className="flex items-center justify-center gap-3 rounded-b-2xl border-x border-b border-[#222] bg-black px-4 py-2 sm:gap-6 md:gap-10 md:rounded-b-3xl md:px-7">
              {topBadge
                ? topBadge
                : navItems.map((item) => (
                    <a
                      key={item}
                      href="#"
                      className="text-[10px] text-[#888] transition-colors hover:text-white sm:text-xs md:text-sm"
                    >
                      {item}
                    </a>
                  ))}
            </div>
          </nav>
        )}

        {/* Hero content */}
        <div className="relative z-10 flex min-h-[calc(100vh-2rem)] flex-col justify-end px-5 pb-6 pt-28 sm:px-8 md:px-10 md:pb-10">
          <div className="grid grid-cols-12 items-end gap-6">
            <div className="col-span-12 lg:col-span-8">
              {eyebrow && (
                <motion.p
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#333] bg-[#121212]/90 px-3.5 py-1 text-xs font-medium text-[#ccc]"
                >
                  {eyebrow}
                </motion.p>
              )}

              <h1
                className="font-medium leading-[0.86] tracking-[-0.06em] text-[13.5vw] sm:text-[12vw] md:text-[10.5vw] lg:text-[8.5vw]"
                style={{ color: isLight ? '#14532d' : '#E1E0CC' }}
              >
                <WordsPullUp text={title} showAsterisk />
              </h1>
            </div>

            <div className="col-span-12 flex flex-col gap-5 pb-2 lg:col-span-4 lg:pb-3">
              <motion.p
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="text-sm leading-relaxed text-[#b3b3b3] sm:text-base"
              >
                {description}
              </motion.p>

              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-wrap items-center gap-3"
              >
                <button
                  type="button"
                  onClick={onCtaClick}
                  className="group inline-flex items-center gap-2.5 self-start rounded-full bg-[#ededed] py-1.5 pl-5 pr-1.5 text-sm font-medium text-black transition-all hover:gap-3.5 hover:bg-white sm:text-base cursor-pointer"
                >
                  {ctaLabel}
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform group-hover:scale-110 sm:h-10 sm:w-10 ${
                      isLight ? 'bg-white' : 'bg-black'
                    }`}
                  >
                    <ArrowRight
                      className="h-4 w-4"
                      style={{ color: isLight ? '#16a34a' : '#E1E0CC' }}
                    />
                  </span>
                </button>

                {secondaryCtaLabel && (
                  <a
                    href={secondaryCtaHref}
                    className="inline-flex items-center rounded-full border border-[#333] bg-[#121212]/90 px-5 py-3 text-sm font-medium text-white transition hover:border-[#666]"
                  >
                    {secondaryCtaLabel}
                  </a>
                )}
              </motion.div>
            </div>
          </div>

          {stats && stats.length > 0 && (
            <motion.dl
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="mt-8 grid grid-cols-2 gap-3 border-t border-[#222] pt-6 sm:grid-cols-4 sm:gap-4"
            >
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-[#222] bg-[#121212]/90 px-4 py-3"
                >
                  <dt className="text-[11px] font-medium uppercase tracking-wider text-[#888]">
                    {stat.label}
                  </dt>
                  <dd className="mt-1 text-xl font-bold text-white sm:text-2xl">{stat.value}</dd>
                </div>
              ))}
            </motion.dl>
          )}
        </div>
      </div>
    </section>
  );
};

export { PrismaHero };
