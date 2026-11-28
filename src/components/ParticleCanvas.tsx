import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';

export interface ParticleCanvasHandle {
  spawnBurst: (clientX?: number, clientY?: number, count?: number, color?: string) => void;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  decay: number;
  color: string;
}

const POOL_SIZE = 120;

export const ParticleCanvas = forwardRef<ParticleCanvasHandle>(function ParticleCanvas(_, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const poolRef = useRef<Particle[]>(
    Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 3,
      life: 0,
      decay: 0.03,
      color: '#FBBF24',
    }))
  );
  const cursorRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const startLoopRef = useRef<(() => void) | null>(null);

  useImperativeHandle(ref, () => ({
    spawnBurst(clientX?: number, clientY?: number, count = 8, color = '#FBBF24') {
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      const canvas = canvasRef.current;
      if (!canvas) return;
      const originX = clientX ?? canvas.clientWidth * 0.5;
      const originY = clientY ?? canvas.clientHeight * 0.38;

      const pool = poolRef.current;
      for (let i = 0; i < count; i++) {
        const idx = cursorRef.current;
        cursorRef.current = (cursorRef.current + 1) % POOL_SIZE;
        const p = pool[idx];
        const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.1;
        const speed = 1.8 + Math.random() * 4.2;
        p.active = true;
        p.x = originX + (Math.random() - 0.5) * 24;
        p.y = originY + (Math.random() - 0.5) * 16;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - 1.2;
        p.radius = 2 + Math.random() * 2.5;
        p.life = 1;
        p.decay = 0.024 + Math.random() * 0.014;
        p.color = color;
      }

      startLoopRef.current?.();
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let lastTs = performance.now();
    const render = (now: number) => {
      const dt = Math.min((now - lastTs) / 16.67, 2.5);
      lastTs = now;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      let anyActive = false;
      const pool = poolRef.current;
      for (let i = 0; i < POOL_SIZE; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.14 * dt;
        p.life -= p.decay * dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        anyActive = true;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (anyActive) {
        rafRef.current = requestAnimationFrame(render);
      } else {
        rafRef.current = null;
      }
    };

    startLoopRef.current = () => {
      if (rafRef.current !== null) return;
      lastTs = performance.now();
      rafRef.current = requestAnimationFrame(render);
    };

    return () => {
      startLoopRef.current = null;
      window.removeEventListener('resize', resize);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="particle-canvas"
      className="fixed inset-0 w-full h-full pointer-events-none z-40"
      aria-hidden="true"
    />
  );
});
