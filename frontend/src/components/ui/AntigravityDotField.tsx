import { useEffect, useRef } from 'react';

interface DotParticle {
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseRadius: number;
  color: string;
  phase: number;
}

const ACCENT_COLORS = ['#4285F4', '#34A853', '#FBBC05', '#EA4335', '#93C5FD'];

export function AntigravityDotField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let dots: DotParticle[] = [];
    let rafId = 0;

    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
    };

    const buildGrid = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || window.innerWidth;
      height = rect.height || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const spacing = 32;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = (width - (cols - 1) * spacing) / 2;
      const offsetY = (height - (rows - 1) * spacing) / 2;

      const nextDots: DotParticle[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const homeX = offsetX + c * spacing;
          const homeY = offsetY + r * spacing;
          const color = ACCENT_COLORS[(r * 7 + c * 3) % ACCENT_COLORS.length];
          nextDots.push({
            homeX,
            homeY,
            x: homeX,
            y: homeY,
            vx: 0,
            vy: 0,
            baseRadius: 1.45,
            color,
            phase: (r * 0.45 + c * 0.35) % (Math.PI * 2),
          });
        }
      }
      dots = nextDots;
    };

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = clientX - rect.left;
      pointer.y = clientY - rect.top;
      pointer.active =
        pointer.x >= -100 &&
        pointer.y >= -100 &&
        pointer.x <= rect.width + 100 &&
        pointer.y <= rect.height + 100;
    };

    const handlePointerMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);
    const handleMouseMove = (e: MouseEvent) => updatePointer(e.clientX, e.clientY);
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const handlePointerLeave = () => {
      pointer.active = false;
    };

    buildGrid();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(buildGrid) : null;
    resizeObserver?.observe(canvas);

    window.addEventListener('resize', buildGrid);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('mouseleave', handlePointerLeave);
    window.addEventListener('touchend', handlePointerLeave);

    let tick = 0;
    const influenceRadius = 210;

    const render = () => {
      tick += 0.022;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const ambientX = Math.sin(tick + d.phase) * 1.6;
        const ambientY = Math.cos(tick * 0.9 + d.phase) * 1.6;
        let targetX = d.homeX + ambientX;
        let targetY = d.homeY + ambientY;

        let proximity = 0;
        if (pointer.active) {
          const dx = d.x - pointer.x;
          const dy = d.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < influenceRadius && dist > 0.001) {
            proximity = 1 - dist / influenceRadius;
            const push = proximity * proximity * 64;
            const nx = dx / dist;
            const ny = dy / dist;
            targetX += nx * push - ny * proximity * 16;
            targetY += ny * push + nx * proximity * 16;
          }
        }

        d.vx = (d.vx + (targetX - d.x) * 0.14) * 0.78;
        d.vy = (d.vy + (targetY - d.y) * 0.14) * 0.78;
        d.x += d.vx;
        d.y += d.vy;

        const radius = d.baseRadius + proximity * 2.2;
        ctx.beginPath();
        ctx.arc(d.x, d.y, radius, 0, Math.PI * 2);
        if (proximity > 0.06) {
          ctx.fillStyle = d.color;
          ctx.globalAlpha = 0.3 + proximity * 0.7;
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.16;
        }
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(render);
    };

    render();

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', buildGrid);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('touchend', handlePointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none block h-full w-full"
    />
  );
}
