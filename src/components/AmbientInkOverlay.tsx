import React, { useEffect, useRef } from 'react';
import { useGameStore } from '../game/store';

interface DriftParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  alpha: number;
  kind: 'leaf' | 'mote';
}

export const AmbientInkOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const realmId = useGameStore((s) => s.realmId);
  const focusActive = useGameStore((s) => s.focusActive);
  const realmRef = useRef(realmId);
  const focusRef = useRef(focusActive);

  useEffect(() => {
    realmRef.current = realmId;
    focusRef.current = focusActive;
  }, [realmId, focusActive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const particles: DriftParticle[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < 24; i++) {
      const isLeaf = i < 10;
      particles.push({
        x: Math.random() * (canvas.width || 1000),
        y: Math.random() * (canvas.height || 680),
        vx: isLeaf ? -0.35 - Math.random() * 0.45 : (Math.random() - 0.5) * 0.25,
        vy: isLeaf ? 0.28 + Math.random() * 0.42 : -0.18 - Math.random() * 0.28,
        size: isLeaf ? 5 + Math.random() * 5 : 1.6 + Math.random() * 2.2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.025,
        alpha: isLeaf ? 0.14 + Math.random() * 0.14 : 0.22 + Math.random() * 0.3,
        kind: isLeaf ? 'leaf' : 'mote',
      });
    }

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const r = realmRef.current;
      const isGold = r >= 5 || focusRef.current;
      const isImmortal = r >= 11;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;

        if (p.kind === 'leaf') {
          if (p.x < -20) p.x = w + 15;
          if (p.y > h + 20) {
            p.y = -15;
            p.x = Math.random() * w;
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = isImmortal ? '#d97706' : isGold ? '#b45309' : '#2e6f5e';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.32, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          if (p.y < -15) {
            p.y = h + 12;
            p.x = Math.random() * w;
          }
          if (p.x < -10) p.x = w + 10;
          if (p.x > w + 10) p.x = -10;
          ctx.save();
          ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(p.rot * 3));
          ctx.fillStyle = isGold ? '#eab308' : '#34d399';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-10 w-full h-full"
    />
  );
};
