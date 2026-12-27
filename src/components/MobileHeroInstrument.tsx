'use client';

import { useEffect, useRef } from 'react';
import { clamp, lerp, prefersReducedMotion } from '@/engine/shared/canvas-utils';

interface MobileHeroInstrumentProps {
  onBearingChange?: (deg: number) => void;
  onPulse?: (x: number, y: number) => void;
}

/**
 * Signature Mobile Hero Instrument (pure Canvas2D, zero WebGL, pauses off-screen!)
 * - Concentric antique-brass degree rings & vernier markers reacting to horizontal drag + scroll
 * - Living damped dual-harmonic seismograph waveform behind the title (spikes on tap/drag/scroll!)
 * - Subtle crosshair registration grid nodding to PhaseSight metrology + CyberMesh zero-trust rings
 */
export function MobileHeroInstrument({ onBearingChange, onPulse }: MobileHeroInstrumentProps) {
  const cvRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const reduce = prefersReducedMotion();
    let w = 1;
    let h = 1;
    let dpr = 1;
    let visible = true;

    let angle = 0;
    let targetAngle = 0;
    let vel = 0.08;
    let waveEnergy = 0.42; // subtle initial settle spike on arrival!
    let scrollProgress = 0;
    let lastReportedDeg = -1;

    let dragging = false;
    let pid: number | null = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastT = 0;
    let horizLocked = false;

    const resize = () => {
      const rect = cv.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const onScroll = () => {
      const sy = window.scrollY;
      const next = clamp(sy / Math.max(1, window.innerHeight * 0.85), 0, 1);
      const delta = Math.abs(next - scrollProgress);
      scrollProgress = next;
      if (!reduce && delta > 0.002) {
        waveEnergy = Math.min(1.0, waveEnergy + delta * 1.9);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const host = cv.parentElement;
      if (!host || !host.contains(e.target as Node)) return;
      if ((e.target as Element | null)?.closest?.('a, button')) return;
      pid = e.pointerId;
      startX = lastX = e.clientX;
      startY = e.clientY;
      lastT = performance.now();
      horizLocked = false;
      dragging = true;
      if (!reduce) {
        waveEnergy = Math.min(1.0, waveEnergy + 0.34);
        onPulse?.(e.clientX, e.clientY);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pid) return;
      const dxFromStart = e.clientX - startX;
      const dyFromStart = e.clientY - startY;
      if (!horizLocked) {
        if (Math.hypot(dxFromStart, dyFromStart) < 7) return;
        if (Math.abs(dyFromStart) > Math.abs(dxFromStart) * 1.2) {
          dragging = false;
          pid = null;
          return;
        }
        horizLocked = true;
      }
      const now = performance.now();
      const dt = Math.max((now - lastT) * 0.001, 0.004);
      const dx = e.clientX - lastX;
      const dA = (dx / Math.max(w * 0.55, 160)) * Math.PI * 0.9;
      angle += dA;
      targetAngle = angle;
      vel = lerp(vel, clamp(dA / dt, -8, 8), 0.35);
      waveEnergy = Math.min(1.0, waveEnergy + Math.abs(dx) * 0.008);
      lastX = e.clientX;
      lastT = now;
    };

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      pid = null;
      if (horizLocked) {
        targetAngle = angle + vel * 0.28;
      }
      horizLocked = false;
    };

    const onResize = () => {
      const nw = cv.getBoundingClientRect().width;
      if (Math.abs(nw - w) < 2) return;
      resize();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', endDrag, { passive: true });
    window.addEventListener('pointercancel', endDrag, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    const io = new IntersectionObserver(
      (entries) => {
        visible = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.01 }
    );
    if (cv.parentElement) io.observe(cv.parentElement);

    let rafId = 0;
    let prev = performance.now();
    let t = 0;
    const introStart = performance.now();

    const drawTicks = (cx: number, cy: number, r: number, count: number, rot: number, alpha: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const major = i % 6 === 0;
        const mid = i % 3 === 0;
        const len = major ? 10 : mid ? 6 : 3.2;
        const x0 = Math.cos(a) * r;
        const y0 = Math.sin(a) * r;
        const x1 = Math.cos(a) * (r - len);
        const y1 = Math.sin(a) * (r - len);
        ctx.strokeStyle = major
          ? `rgba(222, 188, 122, ${(alpha * 0.85).toFixed(3)})`
          : `rgba(200, 169, 106, ${(alpha * (mid ? 0.48 : 0.25)).toFixed(3)})`;
        ctx.lineWidth = major ? 1.15 : 0.7;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawFrame = (now: number) => {
      if (!visible || document.hidden) {
        prev = now;
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      const dt = clamp((now - prev) * 0.001, 0.001, 0.05);
      prev = now;
      if (!reduce) t += dt;

      // Smooth 0.9s architectural ring lock-in reveal on first load
      const introU = reduce ? 1 : clamp((now - introStart) / 920, 0, 1);
      const introEase = 1 - Math.pow(1 - introU, 3);

      if (!dragging && !reduce) {
        vel += (targetAngle - angle) * 1.4 * dt;
        vel *= Math.exp(-dt * 2.6);
        angle += vel * dt + dt * 0.042;
        targetAngle += dt * 0.042;
      }
      waveEnergy = Math.max(0.06, waveEnergy * Math.exp(-dt * 1.45));

      const expand = 1 + scrollProgress * 0.52;
      const fade = (1 - scrollProgress * 0.85) * introEase;
      if (fade <= 0.01) {
        ctx.clearRect(0, 0, w, h);
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      const cx = w * 0.5;
      const cy = h * 0.46;
      const baseR = Math.min(w * 0.46, h * 0.27) * (0.86 + introEase * 0.14) * expand;
      const scrollRot = scrollProgress * 0.95;

      ctx.clearRect(0, 0, w, h);

      // 1. Subtle radial warm brass halo behind the instrument core
      const glow = ctx.createRadialGradient(cx, cy, baseR * 0.08, cx, cy, baseR * 1.45);
      glow.addColorStop(0, `rgba(208, 168, 96, ${(0.095 * fade).toFixed(3)})`);
      glow.addColorStop(0.45, `rgba(148, 118, 72, ${(0.032 * fade).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(7, 8, 10, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // 2. Hairline cross-axis registration lines (architectural blueprint feel!)
      ctx.strokeStyle = `rgba(200, 169, 106, ${(0.10 * fade).toFixed(3)})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, cy - baseR * 1.38);
      ctx.lineTo(cx, cy + baseR * 1.38);
      ctx.stroke();

      // 3. Outer degree ring (sweeps into lock on intro)
      const outerR = baseR * 1.18;
      ctx.strokeStyle = `rgba(200, 169, 106, ${(0.22 * fade).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * introEase);
      ctx.stroke();
      drawTicks(cx, cy, outerR, 72, angle * 0.65 + scrollRot, 0.55 * fade);

      // 4. Middle segmented calibrated arc ring (counter-rotating)
      const midR = baseR * 0.92;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-angle * 0.95 - scrollRot * 0.7);
      const segs = [
        [0.08, 0.88, 0.58],
        [1.18, 2.34, 0.30],
        [2.72, 3.85, 0.62],
        [4.18, 5.18, 0.28],
        [5.48, 6.08, 0.45],
      ];
      segs.forEach(([a0, a1, aAlpha]) => {
        ctx.strokeStyle = `rgba(218, 184, 118, ${(aAlpha * fade).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(0, 0, midR, a0, lerp(a0, a1, introEase));
        ctx.stroke();
      });

      // Orbiting vernier bead catching candlelight
      const bx = Math.cos(0.48) * midR;
      const by = Math.sin(0.48) * midR;
      ctx.fillStyle = `rgba(255, 232, 180, ${(0.92 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(218, 184, 118, ${(0.40 * fade).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 5. Inner delicate elliptical silver ring (tilted parallax cue)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle * 0.35 + 0.42);
      ctx.strokeStyle = `rgba(186, 198, 218, ${(0.20 * fade).toFixed(3)})`;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.ellipse(0, 0, baseR * 0.68, baseR * 0.68 * (0.42 + Math.abs(Math.sin(angle * 0.5)) * 0.36), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 6. Living damped dual-harmonic optical seismograph waveform running right behind the name
      const drawWave = (amp: number, freq: number, speed: number, col: string, lw: number) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        const steps = 88;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const x = u * w;
          // Smooth Gaussian window so wave pins cleanly to hairline at viewport edges
          const d = (u - 0.5) * 2.0;
          const env = Math.exp(-d * d * 2.8);
          const yOff =
            (Math.sin(u * Math.PI * freq - t * speed + angle * 1.4) * 0.68 +
              Math.sin(u * Math.PI * (freq * 1.92) + t * (speed * 0.74)) * 0.32) *
            amp *
            env *
            waveEnergy;
          if (i === 0) ctx.moveTo(x, cy + yOff);
          else ctx.lineTo(x, cy + yOff);
        }
        ctx.stroke();
      };

      drawWave(46, 5.2, 3.1, `rgba(218, 184, 118, ${(0.42 * fade).toFixed(3)})`, 1.1);
      drawWave(34, 7.6, -2.5, `rgba(186, 204, 228, ${(0.26 * fade).toFixed(3)})`, 0.8);

      // Broadcast subtle integer azimuth degree to hero readout only when changed
      const deg = (((Math.round(((angle + scrollRot) * 180) / Math.PI) % 360) + 360) % 360);
      if (deg !== lastReportedDeg) {
        lastReportedDeg = deg;
        onBearingChange?.(deg);
      }

      if (!reduce) rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('resize', onResize);
    };
  }, [onBearingChange, onPulse]);

  return <canvas ref={cvRef} className="ml-instrument-canvas" aria-hidden="true" />;
}
