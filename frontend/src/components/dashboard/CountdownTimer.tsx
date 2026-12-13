import { Clock, ExternalLink, PictureInPicture2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { useTheme } from '@/context/ThemeContext';
import { useHackathonTimer } from '@/contexts/TimerContext';
import { EVENT_INFO } from '../../data/hackathonData';

export interface TimeLeft {
  hours: string;
  minutes: string;
  seconds: string;
  modeLabel: string;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function useHackathonCountdown(): TimeLeft {
  const { timerState, remainingSeconds } = useHackathonTimer();

  const totalHours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;

  const isScheduledFuture =
    timerState.status === 'running' &&
    Boolean(timerState.start_time) &&
    new Date(timerState.start_time!).getTime() > Date.now();

  const modeLabel = isScheduledFuture
    ? `Scheduled · ${new Date(timerState.start_time!).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : timerState.status === 'running'
      ? 'Live Hackathon Timer'
      : timerState.status === 'paused'
        ? 'Hackathon Timer · Paused'
        : timerState.status === 'ended'
          ? 'Hackathon Ended'
          : 'Hackathon Countdown · Ready';

  return {
    hours: pad(totalHours),
    minutes: pad(minutes),
    seconds: pad(seconds),
    modeLabel,
  };
}

interface CountdownTimerProps {
  isPoppedOut?: boolean;
  onTogglePopOut?: () => void;
}

function TimeCell({
  value,
  label,
  isColon = false,
  isLight = false,
}: {
  value: string;
  label: string;
  isColon?: boolean;
  isLight?: boolean;
}) {
  return (
    <span className="flex flex-col items-center leading-none">
      <span
        className={`text-xl font-bold sm:text-2xl ${
          isColon ? (isLight ? 'text-[#15803d]' : 'text-[#999]') : ''
        }`}
      >
        {value}
      </span>
      <span
        className={`mt-0.5 text-[8px] font-semibold uppercase tracking-[0.18em] ${
          isLight ? 'text-[#334155]' : 'text-[#bbb]'
        }`}
      >
        {isColon ? '\u00a0' : label}
      </span>
    </span>
  );
}

export function CountdownTimer({ isPoppedOut = false, onTogglePopOut }: CountdownTimerProps) {
  const timeLeft = useHackathonCountdown();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <div className="relative overflow-hidden rounded-xl border border-[#222] bg-black px-3.5 py-2.5 sm:px-4">
      <DotMatrixBackground />
      {/* Balanced scrim so timer text has strong contrast while keeping the dot-matrix visible */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-[2] ${
          isLight ? 'bg-white/60' : 'bg-black/55'
        }`}
      />

      <div className="relative z-10 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${
              isLight ? 'text-[#052e16]' : 'text-white'
            }`}
          >
            <Clock className="h-3.5 w-3.5 text-[#ededed]" />
            {timeLeft.modeLabel}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
              isLight ? 'text-[#1e293b]' : 'text-[#ccc]'
            }`}
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            Live · {EVENT_INFO.name}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <div className="flex items-end gap-1.5 font-mono tracking-wider text-white sm:gap-2">
            <TimeCell value={timeLeft.hours} label="HH" isLight={isLight} />
            <TimeCell value=":" label=":" isColon isLight={isLight} />
            <TimeCell value={timeLeft.minutes} label="MM" isLight={isLight} />
            <TimeCell value=":" label=":" isColon isLight={isLight} />
            <TimeCell value={timeLeft.seconds} label="SS" isLight={isLight} />
          </div>

          {onTogglePopOut && (
            <button
              type="button"
              onClick={onTogglePopOut}
              title={isPoppedOut ? 'Close popped-out timer window' : 'Pop out timer as a window'}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-2.5 py-1 text-[11px] font-semibold text-[#ccc] transition hover:border-[#666] hover:text-white cursor-pointer"
            >
              {isPoppedOut ? (
                <>
                  <X className="h-3 w-3" />
                  <span className="hidden sm:inline">Close Pop-out</span>
                </>
              ) : (
                <>
                  <PictureInPicture2 className="h-3 w-3" />
                  <span className="hidden sm:inline">Pop Out</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface PopoutTimerHostProps {
  isOpen: boolean;
  popoutWindow: Window | null;
  onClose: () => void;
}

export function PopoutTimerHost({ isOpen, popoutWindow, onClose }: PopoutTimerHostProps) {
  const timeLeft = useHackathonCountdown();
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const popoutCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isOpen || !popoutWindow || popoutWindow.closed || !mountNode) return;
    const canvas = popoutCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let active = true;
    let rafId = 0;

    const resize = () => {
      const dpr = popoutWindow.devicePixelRatio || 1;
      const w = popoutWindow.innerWidth || 360;
      const h = popoutWindow.innerHeight || 210;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    popoutWindow.addEventListener('resize', resize);

    const startTime = performance.now();
    const opacities = isLight
      ? [0.12, 0.25, 0.45, 0.65, 0.85, 0.95, 1.0, 1.0]
      : [0.2, 0.3, 0.45, 0.6, 0.75, 0.85, 0.95, 1.0];

    const draw = () => {
      if (!active) return;
      const w = popoutWindow.innerWidth || 360;
      const h = popoutWindow.innerHeight || 210;
      const t = (performance.now() - startTime) / 1000;
      ctx.clearRect(0, 0, w, h);

      const step = 11;
      const dotSize = 3;
      const cols = Math.ceil(w / step);
      const rows = Math.ceil(h / step);
      const bucket = Math.floor(t / 1.8);

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const seed = Math.sin(c * 12.9898 + r * 78.233 + bucket * 37.719) * 43758.5453;
          const frac = seed - Math.floor(seed);
          const alpha = opacities[Math.floor(frac * opacities.length)] * 0.75;
          ctx.fillStyle = isLight
            ? `rgba(0, 0, 0, ${alpha})`
            : `rgba(255, 255, 255, ${alpha})`;
          ctx.fillRect(c * step + 2, r * step + 2, dotSize, dotSize);
        }
      }

      rafId = popoutWindow.requestAnimationFrame(draw);
    };
    draw();

    return () => {
      active = false;
      popoutWindow.removeEventListener('resize', resize);
      if (rafId) popoutWindow.cancelAnimationFrame(rafId);
    };
  }, [isOpen, popoutWindow, mountNode, isLight]);

  useEffect(() => {
    if (!isOpen || !popoutWindow || popoutWindow.closed) {
      setMountNode(null);
      return;
    }

    const doc = popoutWindow.document;
    doc.title = `${EVENT_INFO.name} · Live Timer`;

    doc.head.innerHTML = '';
    const style = doc.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body, #hacksphere-popout-root { width: 100%; height: 100%; }
      body { font-family: Inter, system-ui, -apple-system, sans-serif; overflow: hidden; }
      @keyframes pulseDot {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.4; }
      }
    `;
    doc.head.appendChild(style);

    doc.body.innerHTML = '';
    const container = doc.createElement('div');
    container.id = 'hacksphere-popout-root';
    doc.body.appendChild(container);
    setMountNode(container);

    const handleClosed = () => {
      onClose();
    };
    popoutWindow.addEventListener('pagehide', handleClosed);
    popoutWindow.addEventListener('beforeunload', handleClosed);

    return () => {
      popoutWindow.removeEventListener('pagehide', handleClosed);
      popoutWindow.removeEventListener('beforeunload', handleClosed);
      setMountNode(null);
    };
  }, [isOpen, popoutWindow, onClose]);

  if (!isOpen) return null;

  // External browser / Document PiP window via portal
  if (popoutWindow && !popoutWindow.closed && mountNode) {
    const bg = isLight ? '#ffffff' : '#000000';
    const scrimBg = isLight ? 'rgba(255, 255, 255, 0.45)' : 'rgba(0, 0, 0, 0.45)';
    const cardBg = isLight ? 'rgba(240, 253, 244, 0.92)' : 'rgba(18, 18, 18, 0.9)';
    const borderColor = isLight ? '#000000' : '#333333';
    const textPrimary = isLight ? '#052e16' : '#ffffff';
    const textMuted = isLight ? '#334155' : '#aaaaaa';
    const colonColor = isLight ? '#15803d' : '#777777';
    const dotColor = isLight ? '#16a34a' : '#34d399';

    return createPortal(
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          backgroundColor: bg,
          color: textPrimary,
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        <canvas
          ref={popoutCanvasRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: scrimBg,
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />

        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <span
            style={{
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: textPrimary,
            }}
          >
            {timeLeft.modeLabel}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '2px 8px',
              borderRadius: '9999px',
              border: `1px solid ${borderColor}`,
              backgroundColor: cardBg,
              fontSize: '10px',
              fontWeight: 700,
              color: textPrimary,
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '9999px',
                backgroundColor: dotColor,
                animation: 'pulseDot 1.6s ease-in-out infinite',
              }}
            />
            LIVE
          </span>
        </div>

        <div
          style={{
            position: 'relative',
            zIndex: 2,
            flex: 1,
            margin: '8px 0',
            borderRadius: '12px',
            border: `1.5px solid ${borderColor}`,
            backgroundColor: cardBg,
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          }}
        >
          {[
            { val: timeLeft.hours, lbl: 'HH' },
            { val: ':', lbl: '', colon: true },
            { val: timeLeft.minutes, lbl: 'MM' },
            { val: ':', lbl: '', colon: true },
            { val: timeLeft.seconds, lbl: 'SS' },
          ].map((item, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                lineHeight: 1,
              }}
            >
              <span
                style={{
                  fontSize: 'clamp(1.6rem, 10vw, 2.35rem)',
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                  color: item.colon ? colonColor : textPrimary,
                }}
              >
                {item.val}
              </span>
              <span
                style={{
                  marginTop: '4px',
                  fontSize: '8px',
                  fontWeight: 700,
                  letterSpacing: '0.18em',
                  color: textMuted,
                }}
              >
                {item.lbl || '\u00a0'}
              </span>
            </div>
          ))}
        </div>

        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '10px',
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: textMuted,
          }}
        >
          <span>{EVENT_INFO.name}</span>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '3px 8px',
              borderRadius: '6px',
              border: `1px solid ${borderColor}`,
              backgroundColor: cardBg,
              color: textPrimary,
              fontSize: '10px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Dock
          </button>
        </div>
      </div>,
      mountNode,
    );
  }

  // Fallback in-app floating mini-window when popups are blocked
  return (
    <div
      className="fixed bottom-5 right-5 z-50 w-72 overflow-hidden rounded-xl border border-[#333] bg-black p-4 shadow-2xl"
      role="dialog"
      aria-label="Floating hackathon timer"
    >
      <DotMatrixBackground />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-[2] ${
          isLight ? 'bg-white/60' : 'bg-black/55'
        }`}
      />

      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#888]">
            <ExternalLink className="h-3 w-3 text-emerald-400" />
            {timeLeft.modeLabel}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close floating timer"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#333] bg-[#121212] text-[#aaa] transition hover:border-[#666] hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-center rounded-lg border border-[#222] bg-[#121212]/85 py-3.5 font-mono text-3xl font-bold tracking-wider text-white backdrop-blur-[2px]">
          {timeLeft.hours}:{timeLeft.minutes}:{timeLeft.seconds}
        </div>

        <div className="mt-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-[#777]">
          <span>{EVENT_INFO.name}</span>
          <span>HH : MM : SS</span>
        </div>
      </div>
    </div>
  );
}
