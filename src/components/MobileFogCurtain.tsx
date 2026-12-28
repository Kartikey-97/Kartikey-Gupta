'use client';

import { useEffect, useRef, useState } from 'react';
import { clamp, createRNG, prefersReducedMotion, smoothstep } from '@/engine/shared/canvas-utils';

interface CurtainPuff {
  bx: number;
  by: number;
  rx: number;
  ry: number;
  baseA: number;
  sp: HTMLCanvasElement;
  phase: number;
  driftSpd: number;
  side: -1 | 1;
  horizPush: number;
  travel: number;
  bandDelay: number;
}

interface MobileFogCurtainProps {
  ready?: boolean;
}

/**
 * Fast 1-Second Vertical Gray Fog Opening for Mobile (zero WebGL, frame 0 synchronous):
 * Holds drifting gray fog briefly (~280ms), then parts vertically (~720ms) into the open
 * obsidian Hero and Seven Lights centerpiece, totaling ~1.0s before unmounting cleanly.
 */
export function MobileFogCurtain({ ready = true }: MobileFogCurtainProps) {
  const [mounted, setMounted] = useState(true);
  const [parting, setParting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!ready) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = prefersReducedMotion();
    const rng = createRNG(1337);
    let disposed = false;
    let isParting = false;
    let partStartSec = 0;
    let rafId = 0;

    const makeCloud = (r: number, g: number, b: number, seed: number) => {
      const sp = document.createElement('canvas');
      sp.width = 224;
      sp.height = 160;
      const sc = sp.getContext('2d');
      if (!sc) return sp;
      const lobes: [number, number, number, number][] = [
        [112, 80, 74, 0.56],
        [68 + (seed % 14), 72, 58, 0.40],
        [156 - (seed % 12), 86, 60, 0.38],
        [98, 56 + (seed % 10), 50, 0.32],
        [128, 106 - (seed % 10), 52, 0.30],
      ];
      for (const [lx, ly, lr, la] of lobes) {
        const gr = sc.createRadialGradient(lx, ly, 4, lx, ly, lr);
        gr.addColorStop(0.0, `rgba(${r},${g},${b},${la})`);
        gr.addColorStop(0.48, `rgba(${r - 12},${g - 12},${b - 10},${(la * 0.45).toFixed(3)})`);
        gr.addColorStop(1.0, `rgba(${r - 22},${g - 22},${b - 18},0)`);
        sc.fillStyle = gr;
        sc.beginPath();
        sc.arc(lx, ly, lr, 0, Math.PI * 2);
        sc.fill();
      }
      return sp;
    };

    const sprites = [
      makeCloud(148, 152, 160, 3),
      makeCloud(118, 122, 132, 11),
      makeCloud(164, 158, 148, 19),
    ];

    const scale = 0.5;
    const cw = Math.max(1, Math.ceil(window.innerWidth * scale));
    const ch = Math.max(1, Math.ceil(window.innerHeight * scale));
    canvas.width = cw;
    canvas.height = ch;

    const puffs: CurtainPuff[] = [];
    for (let i = 0; i < 42; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const distFromSeam = Math.pow(rng(), 1.35) * 0.60;
      const by = ch * (0.5 + side * distFromSeam);
      const bx = cw * (-0.12 + rng() * 1.24);
      const rx = (0.38 + rng() * 0.34) * cw;
      const ry = (0.16 + rng() * 0.16) * ch;
      puffs.push({
        bx,
        by,
        rx,
        ry,
        baseA: 0.42 + rng() * 0.30,
        sp: sprites[i % sprites.length],
        phase: rng() * Math.PI * 2,
        driftSpd: 0.6 + rng() * 0.6,
        side,
        horizPush: (rng() - 0.5) * cw * 0.22,
        travel: ch * (0.66 + rng() * 0.36),
        bandDelay: clamp(distFromSeam * 0.28, 0, 0.18),
      });
    }

    // Total opening duration: ~280ms hold + ~720ms vertical part = ~1.0s
    const holdMs = reduce ? 40 : 280;
    const partTimer = window.setTimeout(() => {
      if (disposed) return;
      isParting = true;
      partStartSec = performance.now() * 0.001;
      setParting(true);
    }, holdMs);

    const render = (now: number) => {
      if (disposed) return;
      const t = now * 0.001;
      ctx.clearRect(0, 0, cw, ch);

      const partDur = reduce ? 0.22 : 0.72;
      const p = isParting ? clamp((t - partStartSec) / partDur, 0, 1) : 0;

      if (isParting && p >= 1) {
        canvas.width = 0;
        canvas.height = 0;
        setMounted(false);
        return;
      }

      const bgAlpha = 1 - smoothstep(0.0, 0.45, p);
      if (bgAlpha > 0.006) {
        const splitGap = smoothstep(0.0, 0.76, p) * ch * 0.58;
        ctx.fillStyle = `rgba(10, 10, 12, ${bgAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, cw, Math.max(0, ch * 0.5 - splitGap));
        ctx.fillRect(0, Math.min(ch, ch * 0.5 + splitGap), cw, ch);
      }

      for (let i = 0; i < puffs.length; i++) {
        const pf = puffs[i];
        const localP = isParting ? smoothstep(pf.bandDelay * 0.4, 0.78 + pf.bandDelay * 0.35, p) : 0;
        const alpha = pf.baseA * (1 - localP);
        if (alpha <= 0.005) continue;

        const driftX = Math.cos(t * pf.driftSpd + pf.phase) * 14;
        const driftY = Math.sin(t * pf.driftSpd * 0.7 + pf.phase) * 6;
        const eased = localP * localP;
        const cx = pf.bx + driftX + pf.horizPush * eased;
        const cy = pf.by + driftY + pf.side * pf.travel * eased;
        const scaleR = 1 + localP * 0.26;

        ctx.globalAlpha = clamp(alpha, 0, 0.90);
        ctx.drawImage(pf.sp, cx - pf.rx * scaleR, cy - pf.ry * scaleR, pf.rx * 2 * scaleR, pf.ry * 2 * scaleR);
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    };

    render(performance.now());

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(partTimer);
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [ready]);

  if (!mounted) return null;

  return (
    <div className={`ml-fog-curtain${parting ? ' is-parting' : ''}`} aria-hidden="true">
      <canvas ref={canvasRef} className="ml-fog-curtain-canvas" />
      <div className="ml-fog-curtain-sigil">
        <span className="ml-fog-curtain-dot" />
        <span>Above the Gray Fog</span>
      </div>
    </div>
  );
}
