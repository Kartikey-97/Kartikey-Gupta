'use client';

import { useEffect, useRef } from 'react';
import { clamp, lerp, createRNG, prefersReducedMotion } from '@/engine/shared/canvas-utils';
import { subscribeScroll } from '@/engine/shared/scroll-coordinator';

/**
 * Unified Full-Viewport Storytelling Atmosphere (1 single Canvas2D, z-index: 1 behind UI)
 * --------------------------------------------------------------------------------------
 * Replaces all geometric rings/arches/optical-illusion dividers with pure cinema:
 * - Organic FBM mist plumes (matching Hero's fog) drifting smoothly with subtle extra
 *   veil density right across chapter boundaries — never repeating geometric tunnels.
 * - One continuous weather & particle world morphing seamlessly on scroll:
 *     Hero     : Cool steel-gray fog wisps
 *     About    : Warm golden candle-dust motes drifting slowly upward
 *     Stack    : Fine diagonal storm rain + cool overcast slate mist
 *     Projects : Rain fades out -> warm candlelit amber dust in quiet vault light
 *     Contact  : Desaturated cool silver-ivory motes drifting in hushed stillness
 * - Subtle scroll-velocity camera weight & air drift (zero dizzy zooming or shaking).
 */

function makeNoise2D(seed: number) {
  const rng = createRNG(seed);
  const perm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const hash = (ix: number, iy: number) => perm[(perm[ix & 255] + (iy & 255)) & 255] / 255;
  const val = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  return (x: number, y: number) =>
    val(x, y) * 0.54 +
    val(x * 2.05 + 11.3, y * 2.05 + 7.1) * 0.28 +
    val(x * 4.13 + 3.7, y * 4.13 + 19.2) * 0.18;
}

function makeMistSprite(seed: number, r: number, g: number, b: number): HTMLCanvasElement {
  const S = 160;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const fbm = makeNoise2D(seed);
  const warp = makeNoise2D(seed + 97);

  for (let y = 0; y < S; y++) {
    const ny = (y / (S - 1)) * 2 - 1;
    for (let x = 0; x < S; x++) {
      const nx = (x / (S - 1)) * 2 - 1;
      const dist = Math.hypot(nx * 0.85, ny * 1.25);
      if (dist >= 1) continue;
      const u = x / S;
      const v = y / S;
      const wx = warp(u * 2.4 + 0.7, v * 2.2 + 1.9) - 0.5;
      const wy = warp(u * 2.3 + 4.1, v * 2.5 + 0.5) - 0.5;
      const n = fbm(u * 3.1 + wx * 1.1, v * 2.9 + wy * 1.1);
      const radial = Math.pow(clamp(1 - dist, 0, 1), 1.8);
      const density = clamp(radial * (0.18 + Math.pow(n, 1.25) * 1.05), 0, 1);
      const k = (y * S + x) * 4;
      d[k] = r;
      d[k + 1] = g;
      d[k + 2] = b;
      d[k + 3] = Math.round(density * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

interface MistBank {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  phase: number;
  baseAlpha: number;
  spriteIdx: number;
}

interface Particle {
  x: number;
  y: number;
  len: number;
  r: number;
  speed: number;
  drift: number;
  phase: number;
  a: number;
}

const CHAPTER_IDS = ['sec-hero', 'sec-about', 'sec-tools', 'sec-projects', 'sec-contact'] as const;

export function StoryAtmosphere() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const reduce = prefersReducedMotion();
    const scale = 0.55;
    let cw = 1;
    let ch = 1;

    // 3 soft natural fog temperatures (cool storm-slate, warm amber-umber, quiet silver)
    const mistSprites = [
      makeMistSprite(11, 118, 138, 168),
      makeMistSprite(29, 166, 126, 78),
      makeMistSprite(47, 152, 160, 174),
    ];

    let banks: MistBank[] = [];
    let motes: Particle[] = [];
    let drops: Particle[] = [];

    const weights = { hero: 1, about: 0, tools: 0, projects: 0, contact: 0 };
    let targetWeights = { ...weights };
    let boundaryIntensity = 0;
    let targetBoundary = 0;
    let lastScrollY = window.scrollY;
    let scrollVel = 0;

    const rebuild = () => {
      const iw = Math.max(1, window.innerWidth);
      const ih = Math.max(1, window.innerHeight);
      cw = cv.width = Math.max(1, Math.floor(iw * scale));
      ch = cv.height = Math.max(1, Math.floor(ih * scale));
      const rng = createRNG(2026);

      banks = Array.from({ length: 14 }, (_, i) => ({
        x: rng() * cw,
        y: (0.08 + rng() * 0.88) * ch,
        rx: (0.28 + rng() * 0.24) * Math.max(cw, ch),
        ry: (0.14 + rng() * 0.14) * ch,
        vx: (3.5 + rng() * 6.5) * (rng() > 0.3 ? 1 : -0.7),
        phase: rng() * Math.PI * 2,
        baseAlpha: 0.045 + rng() * 0.055,
        spriteIdx: i % 3,
      }));

      motes = Array.from({ length: 42 }, () => ({
        x: rng() * cw,
        y: rng() * ch,
        len: 0,
        r: 0.7 + rng() * 1.4,
        speed: 6 + rng() * 12,
        drift: 4 + rng() * 8,
        phase: rng() * Math.PI * 2,
        a: 0.18 + rng() * 0.38,
      }));

      drops = Array.from({ length: 56 }, () => ({
        x: rng() * (cw + 120),
        y: rng() * ch,
        len: 12 + rng() * 20,
        r: 0.65,
        speed: 195 + rng() * 120,
        drift: -28 - rng() * 14,
        phase: 0,
        a: 0.10 + rng() * 0.18,
      }));
    };

    rebuild();
    window.addEventListener('resize', rebuild, { passive: true });

    const unsub = subscribeScroll(({ scrollY, vh, sections }) => {
      const probe = scrollY + vh * 0.5;
      const dy = scrollY - lastScrollY;
      lastScrollY = scrollY;
      scrollVel = clamp(lerp(scrollVel, clamp(dy, -90, 90), 0.35), -90, 90);

      const raw: number[] = [];
      let sum = 0;
      let maxW = 0;

      for (let i = 0; i < CHAPTER_IDS.length; i++) {
        const m = sections[CHAPTER_IDS[i]];
        if (!m) {
          raw.push(i === 0 ? 1 : 0);
          continue;
        }
        const half = Math.max(m.height * 0.54, vh * 0.55);
        const dist = Math.abs(probe - m.center);
        const w = clamp(1 - dist / (half + vh * 0.42), 0, 1);
        const eased = w * w * (3 - 2 * w);
        raw.push(eased);
        sum += eased;
        if (eased > maxW) maxW = eased;
      }

      if (sum > 0.001) {
        targetWeights = {
          hero: raw[0] / sum,
          about: raw[1] / sum,
          tools: raw[2] / sum,
          projects: raw[3] / sum,
          contact: raw[4] / sum,
        };
      }
      // Subtle mist swell precisely while crossing between any two adjacent rooms!
      targetBoundary = clamp(1 - (maxW / Math.max(sum, 0.001) - 0.5) * 2.0, 0, 1);
    });

    let rafId = 0;
    let prevNow = performance.now();
    let lastDrawNow = 0;
    let tabHidden = document.hidden;

    const frame = (now: number) => {
      if (tabHidden) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(frame);

      // Gentle ~30fps cap for slow atmospheric mist/dust cuts Canvas2D CPU load in half with identical look
      if (now - lastDrawNow < 30) return;
      lastDrawNow = now;

      const dt = clamp((now - prevNow) * 0.001, 0.001, 0.06);
      prevNow = now;
      const t = now * 0.001;

      const k = 1 - Math.exp(-dt * 4.5);
      weights.hero += (targetWeights.hero - weights.hero) * k;
      weights.about += (targetWeights.about - weights.about) * k;
      weights.tools += (targetWeights.tools - weights.tools) * k;
      weights.projects += (targetWeights.projects - weights.projects) * k;
      weights.contact += (targetWeights.contact - weights.contact) * k;
      boundaryIntensity += (targetBoundary - boundaryIntensity) * k;
      scrollVel *= Math.exp(-dt * 8.0);

      // Keep Hero's own interactive fog crisp and skip redundant draws when purely on Hero
      const nonHero = clamp(1 - weights.hero * 0.92, 0.06, 1);
      const rainWeight = clamp(weights.tools * 1.25 - weights.projects * 0.25, 0, 1);
      const moteWeight = clamp(
        weights.about * 0.52 + weights.projects * 0.95 + weights.contact * 0.85,
        0,
        1
      );
      if (nonHero <= 0.07 && rainWeight <= 0.02 && moteWeight <= 0.02) {
        ctx.clearRect(0, 0, cw, ch);
        return;
      }

      ctx.clearRect(0, 0, cw, ch);

      // 1. Soft billowing organic FBM mist wisps (thicker slightly across room crossings, ZERO shapes!)
      const mistBoost = 1 + boundaryIntensity * 1.15 + Math.abs(scrollVel) * 0.004;
      const coolAmt = clamp(weights.tools * 1.15 + weights.contact * 0.3, 0, 1);
      const warmAmt = clamp(weights.about * 0.72 + weights.projects * 1.12, 0, 1);
      const silverAmt = clamp(weights.contact * 1.15 + weights.hero * 0.25, 0, 1);

      for (let i = 0; i < banks.length; i++) {
        const b = banks[i];
        if (!reduce) {
          const wrapW = cw + b.rx * 2.2;
          b.x = ((b.x + b.vx * dt + b.rx * 1.1) % wrapW + wrapW) % wrapW - b.rx * 1.1;
        }
        const yOff = Math.sin(t * 0.14 + b.phase) * 14 - scrollVel * 0.35;
        const tempWeight =
          b.spriteIdx === 0 ? coolAmt : b.spriteIdx === 1 ? warmAmt : silverAmt;
        const alpha = clamp(b.baseAlpha * tempWeight * mistBoost * nonHero, 0, 0.24);
        if (alpha <= 0.004) continue;
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          mistSprites[b.spriteIdx],
          b.x - b.rx,
          b.y + yOff - b.ry,
          b.rx * 2,
          b.ry * 2
        );
      }

      // 2. Continuous diagonal storm rain fading IN naturally as you leave About -> Stack,
      //    then easing gently out as you step into the sealed mahogany Archive!
      if (!reduce && rainWeight > 0.03) {
        ctx.globalAlpha = clamp(rainWeight * 0.34, 0, 0.34);
        ctx.strokeStyle = 'rgba(186, 214, 244, 0.92)';
        ctx.lineWidth = 0.72;
        ctx.beginPath();
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          d.x += d.drift * dt;
          d.y += d.speed * dt;
          if (d.y > ch + 20 || d.x < -30) {
            d.x = Math.random() * (cw + 140);
            d.y = -24 - Math.random() * 40;
          }
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.drift * 0.08, d.y + d.len);
        }
        ctx.stroke();
      }

      // 3. Continuous ambient motes seamlessly shifting color temperature:
      //    warm amber candle-dust (About/Projects) <-> hushed cool silver motes (Contact)
      if (moteWeight > 0.03) {
        const silverMix = clamp(weights.contact * 1.3, 0, 1);
        const mr = Math.round(lerp(240, 214, silverMix));
        const mg = Math.round(lerp(202, 224, silverMix));
        const mb = Math.round(lerp(132, 238, silverMix));
        ctx.fillStyle = `rgb(${mr}, ${mg}, ${mb})`;

        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          if (!reduce) {
            m.x += Math.sin(t * 0.42 + m.phase) * m.drift * dt;
            m.y -= (m.speed * (1 - silverMix * 0.45) + scrollVel * 0.25) * dt;
            if (m.y < -10) {
              m.y = ch + 8;
              m.x = Math.random() * cw;
            }
            if (m.y > ch + 10) {
              m.y = -8;
              m.x = Math.random() * cw;
            }
          }
          const pulse = 0.72 + Math.sin(t * 1.1 + m.phase) * 0.28;
          ctx.globalAlpha = clamp(m.a * moteWeight * pulse * 0.75, 0, 0.52);
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
    };

    const onVisibility = () => {
      tabHidden = document.hidden;
      if (tabHidden) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!reduce && !rafId) {
        prevNow = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (!reduce && !tabHidden) {
      rafId = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', rebuild);
      unsub();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="story-atmosphere"
      aria-hidden="true"
    />
  );
}
