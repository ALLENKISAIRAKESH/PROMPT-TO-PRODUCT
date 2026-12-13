interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  vr: number;
  opacity: number;
  delay: number;
}

const DARK_CONFETTI_COLORS = [
  '#22c55e',
  '#4ade80',
  '#10b981',
  '#facc15',
  '#38bdf8',
  '#f472b6',
  '#a78bfa',
  '#ffffff',
];

const LIGHT_CONFETTI_COLORS = [
  '#16a34a',
  '#15803d',
  '#22c55e',
  '#052e16',
  '#000000',
  '#eab308',
  '#0284c7',
  '#db2777',
];

function createWave(
  count: number,
  originX: number,
  originY: number,
  spreadAngle: number,
  baseAngle: number,
  delay: number,
  colors: string[],
): ConfettiParticle[] {
  return Array.from({ length: count }, () => {
    const angle = baseAngle + (Math.random() - 0.5) * spreadAngle;
    const speed = 6 + Math.random() * 12;
    return {
      x: originX + (Math.random() - 0.5) * 40,
      y: originY + (Math.random() - 0.5) * 24,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.5,
      w: 7 + Math.random() * 7,
      h: 4 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.28,
      opacity: 1,
      delay,
    };
  });
}

export function launchConfetti(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const dpr = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  const isLight = document.documentElement.dataset.theme === 'light';
  const colors = isLight ? LIGHT_CONFETTI_COLORS : DARK_CONFETTI_COLORS;

  const centerX = width * 0.55;
  const centerY = height * 0.55;

  const particles: ConfettiParticle[] = [
    // Heavy center burst right over the team members card
    ...createWave(110, centerX, centerY, Math.PI * 1.4, -Math.PI / 2, 0, colors),
    // Left & right side cannons shooting across the card
    ...createWave(55, width * 0.25, height * 0.65, 1.1, -Math.PI / 3, 90, colors),
    ...createWave(55, width * 0.85, height * 0.65, 1.1, (-2 * Math.PI) / 3, 90, colors),
    // Second celebratory burst
    ...createWave(70, centerX, height * 0.5, Math.PI * 1.5, -Math.PI / 2, 220, colors),
  ];

  const start = performance.now();
  const maxDuration = 3400;

  const tick = (now: number) => {
    const elapsed = now - start;
    ctx.clearRect(0, 0, width, height);

    let anyVisible = false;
    for (const p of particles) {
      if (elapsed < p.delay) {
        anyVisible = true;
        continue;
      }

      p.vy += 0.26;
      p.vx *= 0.988;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vr;
      if (elapsed > 2100) {
        p.opacity = Math.max(0, 1 - (elapsed - 2100) / 1300);
      }

      if (p.y < height + 40 && p.opacity > 0.01) {
        anyVisible = true;
        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
    }

    if (anyVisible && elapsed < maxDuration) {
      window.requestAnimationFrame(tick);
    } else {
      canvas.remove();
    }
  };

  window.requestAnimationFrame(tick);
}
