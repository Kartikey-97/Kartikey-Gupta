'use client';

import { useEffect, useRef, useState } from 'react';
import { clamp, prefersReducedMotion, smoothstep } from '@/engine/shared/canvas-utils';
import { onHeroReady } from '@/engine/shared/stage-lifecycle';

interface FogPuff {
  bx: number;
  by: number;
  r: number;
  baseA: number;
  sp: HTMLCanvasElement;
  phase: number;
  driftSpd: number;
  ang: number;
  normDist: number;
  curlDir: number;
  pushSpeed: number;
}

interface FogCurtainProps {
  label?: string;
  ready?: boolean;
}

export function FogCurtain({ label = 'Above the Gray Fog', ready }: FogCurtainProps) {
  const [mounted, setMounted] = useState(true);
  const [parting, setParting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const triggerRef = useRef<((immediate?: boolean) => void) | null>(null);

  useEffect(() => {
    if (ready && triggerRef.current) {
      triggerRef.current(false);
    }
  }, [ready]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) { setMounted(false); return; }

    if (ready !== undefined && matchMedia('(max-width: 780px), (max-height: 540px)').matches) return;
    const reduceMotion = prefersReducedMotion();
    const bootStartedAt = performance.now();
    let curtainParting = false;
    let partStartSec = 0;
    let rafId = 0;
    let disposed = false;

    const makeFogCluster = (r: number, g: number, b: number, seed: number) => {
      const sp = document.createElement('canvas');
      sp.width = 256;
      sp.height = 256;
      const sc = sp.getContext('2d')!;
      const lobes: [number, number, number, number][] = [
        [128, 128, 122, 0.55],
        [96 + (seed % 18), 114, 92, 0.36],
        [162 - (seed % 16), 138, 96, 0.34],
        [124, 92 + (seed % 14), 84, 0.3],
        [136, 162 - (seed % 14), 88, 0.3],
      ];
      for (const [lx, ly, lr, la] of lobes) {
        const gr = sc.createRadialGradient(lx, ly, 4, lx, ly, lr);
        gr.addColorStop(0.0, `rgba(${r},${g},${b},${la})`);
        gr.addColorStop(0.45, `rgba(${r - 10},${g - 10},${b - 10},${(la * 0.48).toFixed(3)})`);
        gr.addColorStop(1.0, `rgba(${r - 18},${g - 18},${b - 18},0)`);
        sc.fillStyle = gr;
        sc.beginPath();
        sc.arc(lx, ly, lr, 0, Math.PI * 2);
        sc.fill();
      }
      return sp;
    };

    const sprites = [
      makeFogCluster(164, 166, 170, 5),
      makeFogCluster(132, 136, 142, 11),
      makeFogCluster(184, 180, 174, 17),
    ];

    const scale = 0.5;
    let cw = Math.max(1, Math.ceil(window.innerWidth * scale));
    let ch = Math.max(1, Math.ceil(window.innerHeight * scale));
    canvas.width = cw;
    canvas.height = ch;

    const diag = Math.hypot(cw, ch);
    const puffs: FogPuff[] = [];
    for (let i = 0; i < 68; i++) {
      const isCore = i < 24;
      const bx = isCore
        ? cw * (0.18 + Math.random() * 0.64)
        : cw * (-0.08 + Math.random() * 1.16);
      const by = isCore
        ? ch * (0.16 + Math.random() * 0.68)
        : ch * (-0.08 + Math.random() * 1.16);
      const dx = bx - cw * 0.5;
      const dy = by - ch * 0.5;
      const dist = Math.hypot(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);
      const normDist = clamp(dist / (diag * 0.5), 0, 1);

      puffs.push({
        bx,
        by,
        r: (0.2 + Math.random() * 0.24) * Math.max(cw, ch),
        baseA: isCore ? 0.42 + Math.random() * 0.26 : 0.34 + Math.random() * 0.28,
        sp: sprites[i % sprites.length],
        phase: Math.random() * Math.PI * 2,
        driftSpd: 0.35 + Math.random() * 0.45,
        ang,
        normDist,
        curlDir: (i % 2 === 0 ? 1 : -1) * (0.35 + Math.random() * 0.45),
        pushSpeed: (0.44 + Math.random() * 0.36) * Math.max(cw, ch),
      });
    }

    const triggerPart = (immediate = false) => {
      if (curtainParting || disposed) return;
      const elapsed = performance.now() - bootStartedAt;
      const holdTarget = ready !== undefined ? 680 : 320;
      const minHold = immediate || reduceMotion ? 0 : Math.max(0, holdTarget - elapsed);
      window.setTimeout(() => {
        if (curtainParting || disposed) return;
        curtainParting = true;
        partStartSec = performance.now() * 0.001;
        setParting(true);
      }, minHold);
    };

    triggerRef.current = triggerPart;
    const unsubHero = ready === undefined ? onHeroReady((immediate) => triggerPart(immediate)) : () => {};
    if (ready) triggerPart(false);
    const fallbackTimer = window.setTimeout(() => triggerPart(true), ready === undefined ? 2400 : 6000);

    const render = (now: number) => {
      if (disposed) return;
      const t = now * 0.001;
      ctx.clearRect(0, 0, cw, ch);

      const partDur = reduceMotion ? 0.35 : 1.65;
      const partAge = curtainParting ? t - partStartSec : 0;
      const p = curtainParting ? clamp(partAge / partDur, 0, 1) : 0;

      if (curtainParting && p >= 1) {
        canvas.width = 0;
        canvas.height = 0;
        setMounted(false);
        return;
      }

      const bgAlpha = 1 - smoothstep(0.0, 0.52, p);
      if (bgAlpha > 0.005) {
        ctx.fillStyle = `rgba(11, 12, 15, ${bgAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, cw, ch);
      }

      for (let i = 0; i < puffs.length; i++) {
        const pf = puffs[i];
        const localP = curtainParting
          ? smoothstep(pf.normDist * 0.16, 0.72 + pf.normDist * 0.28, p)
          : 0;
        const alpha = pf.baseA * (1 - localP);
        if (alpha <= 0.004) continue;

        const driftX = Math.cos(t * pf.driftSpd + pf.phase) * 26;
        const driftY = Math.sin(t * pf.driftSpd * 0.8 + pf.phase) * 18;
        const swirlAng = pf.ang + pf.curlDir * localP;
        const travel = localP * localP * pf.pushSpeed;

        const cx = pf.bx + driftX + Math.cos(swirlAng) * travel;
        const cy = pf.by + driftY + Math.sin(swirlAng) * travel;
        const rad = pf.r * (1 + localP * 0.38);

        ctx.globalAlpha = clamp(alpha, 0, 0.92);
        ctx.drawImage(pf.sp, cx - rad, cy - rad, rad * 2, rad * 2);
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    };

    // Paint frame 0 synchronously so billowing gray fog is visible immediately with zero black flash!
    render(performance.now());

    return () => {
      disposed = true;
      triggerRef.current = null;
      cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
      unsubHero();
      canvas.width = 0;
      canvas.height = 0;
    };
  }, []);

  if (!mounted) return null;

  return (
    <div className={`fog-curtain${ready !== undefined ? ' world-intro' : ''}${parting ? ' parting' : ''}`} aria-hidden="true">
      <canvas ref={canvasRef} className="fog-curtain-canvas" />
      <div className="fog-curtain-sigil">
        <span className="fog-curtain-dot" />
        <span>{label}</span>
      </div>
    </div>
  );
}
