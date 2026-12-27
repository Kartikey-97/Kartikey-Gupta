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
  side: -1 | 1; // -1 sweeps upward, +1 sweeps downward for vertical parting
  horizPush: number;
  travel: number;
  bandDelay: number;
}

interface MobileFogCurtainProps {
  ready?: boolean;
}

/**
 * Vertical Billowing Gray Fog Opening for Mobile (zero WebGL, frame 0 synchronous):
 * - Holds drifting gray fog over the viewport for ~1.0s once mounted/ready
 * - Then parts VERTICALLY (upper cloud banks sweep up, lower banks sweep down)
 *   revealing the floating Tarot Card & living fog underneath, then unmounts cleanly.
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
        [112, 80, 74, 0.58],
        [68 + (seed % 14), 72, 58, 0.42],
        [156 - (seed % 12), 86, 60, 0.40],
        [98, 56 + (seed % 10), 50, 0.34],
        [128, 106 - (seed % 10), 52, 0.32],
      ];
      for (const [lx, ly, lr, la] of lobes) {
        const gr = sc.createRadialGradient(lx, ly, 4, lx, ly, lr);
        gr.addColorStop(0.0, `rgba(${r},${g},${b},${la})`);
        gr.addColorStop(0.48, `rgba(${r - 12},${g - 12},${b - 10},${(la * 0.46).toFixed(3)})`);
        gr.addColorStop(1.0, `rgba(${r - 22},${g - 22},${b - 18},0)`);
        sc.fillStyle = gr;
        sc.beginPath();
        sc.arc(lx, ly, lr, 0, Math.PI * 2);
        sc.fill();
      }
      return sp;
    };

    const sprites = [
      makeCloud(162, 166, 174, 3),
      makeCloud(130, 134, 144, 11),
      makeCloud(182, 176, 166, 19),
    ];

    const scale = 0.5;
    const cw = Math.max(1, Math.ceil(window.innerWidth * scale));
    const ch = Math.max(1, Math.ceil(window.innerHeight * scale));
    canvas.width = cw;
    canvas.height = ch;

    const puffs: CurtainPuff[] = [];
    for (let i = 0; i < 48; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      // Concentrate thickest banks near the horizontal seam (ch * 0.5) so opening feels theatrical
      const distFromSeam = Math.pow(rng(), 1.35) * 0.62;
      const by = ch * (0.5 + side * distFromSeam);
      const bx = cw * (-0.12 + rng() * 1.24);
      const rx = (0.38 + rng() * 0.34) * cw;
      const ry = (0.16 + rng() * 0.16) * ch;
      puffs.push({
        bx,
        by,
        rx,
        ry,
        baseA: 0.46 + rng() * 0.32,
        sp: sprites[i % sprites.length],
        phase: rng() * Math.PI * 2,
        driftSpd: 0.42 + rng() * 0.52,
        side,
        horizPush: (rng() - 0.5) * cw * 0.24,
        travel: ch * (0.62 + rng() * 0.38),
        bandDelay: clamp(distFromSeam * 0.36, 0, 0.24),
      });
    }

    const holdMs = reduce ? 120 : 1050;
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

      const partDur = reduce ? 0.32 : 1.55;
      const p = isParting ? clamp((t - partStartSec) / partDur, 0, 1) : 0;

      if (isParting && p >= 1) {
        canvas.width = 0;
        canvas.height = 0;
        setMounted(false);
        return;
      }

      // Opening horizontal band clears from the vertical center outward (top half up, bottom half down)
      const bgAlpha = 1 - smoothstep(0.0, 0.42, p);
      if (bgAlpha > 0.006) {
        const splitGap = smoothstep(0.0, 0.72, p) * ch * 0.56;
        ctx.fillStyle = `rgba(9, 10, 13, ${bgAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, cw, Math.max(0, ch * 0.5 - splitGap));
        ctx.fillRect(0, Math.min(ch, ch * 0.5 + splitGap), cw, ch);
      }

      for (let i = 0; i < puffs.length; i++) {
        const pf = puffs[i];
        const localP = isParting ? smoothstep(pf.bandDelay * 0.5, 0.76 + pf.bandDelay * 0.45, p) : 0;
        const alpha = pf.baseA * (1 - localP);
        if (alpha <= 0.005) continue;

        const driftX = Math.cos(t * pf.driftSpd + pf.phase) * 18;
        const driftY = Math.sin(t * pf.driftSpd * 0.7 + pf.phase) * 7;
        const eased = localP * localP;
        const cx = pf.bx + driftX + pf.horizPush * eased;
        const cy = pf.by + driftY + pf.side * pf.travel * eased;
        const scaleR = 1 + localP * 0.28;

        ctx.globalAlpha = clamp(alpha, 0, 0.94);
        ctx.drawImage(pf.sp, cx - pf.rx * scaleR, cy - pf.ry * scaleR, pf.rx * 2 * scaleR, pf.ry * 2 * scaleR);
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    };

    // Draw frame 0 synchronously for zero flash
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
