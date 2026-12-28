'use client';

import { useEffect, useRef, type MutableRefObject } from 'react';
import { clamp, createRNG, prefersReducedMotion, smoothstep } from '@/engine/shared/canvas-utils';

export type SectionChapter = 'hero' | 'about' | 'stack' | 'work' | 'contact';
export type MobileTheme = 'dark' | 'light';

export interface HaloControlState {
  angle: number;
  vel: number;
  pulseSeq: number;
}

interface MobileAtmosphereProps {
  chapter?: SectionChapter;
  theme?: MobileTheme;
  haloControlRef?: MutableRefObject<HaloControlState>;
}

/**
 * Dual-Theme Seven Pure Lights Engine (pure Canvas2D, ~0.54x, zero WebGL):
 * BOTH Dark & Light modes now use the exact same intricate double-warped FBM cloud morphology
 * (counter-rotating A/B cloud pairs + billowing trailing puff wakes + crisp concentric ripples):
 * - Dark mode: Luminous jewel smoke (`screen` blend) over warm obsidian
 * - Light mode: Clean translucent pigment clouds (`source-over`, bright un-muddied daylight tones)
 *   with delicate pearl-and-gold full concentric ripples floating over sunlit linen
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
  const h = (ix: number, iy: number) => perm[(perm[ix & 255] + (iy & 255)) & 255] / 255;
  const val = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = h(ix, iy);
    const b = h(ix + 1, iy);
    const c = h(ix, iy + 1);
    const d = h(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  return (x: number, y: number) =>
    val(x, y) * 0.52 +
    val(x * 2.06 + 13.7, y * 2.06 + 7.3) * 0.29 +
    val(x * 4.18 + 4.1, y * 4.18 + 19.1) * 0.19;
}

function makeCloudSprite(
  seed: number,
  r: number,
  g: number,
  b: number,
  size = 152,
  softness = 2.0
): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const fbm = makeNoise2D(seed);
  const warp = makeNoise2D(seed + 151);

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const dist = Math.hypot(nx, ny);
      if (dist >= 1) continue;
      const u = x / size;
      const v = y / size;
      const wx = warp(u * 2.5 + 0.7, v * 2.5 + 1.4) - 0.5;
      const wy = warp(u * 2.5 + 4.3, v * 2.5 + 0.6) - 0.5;
      const n = fbm(u * 3.1 + wx * 1.65, v * 3.1 + wy * 1.65);
      const radial = Math.pow(clamp(1 - dist, 0, 1), softness);
      const cloud = Math.pow(clamp((n - 0.20) / 0.80, 0, 1), 1.24);
      const a = clamp(radial * (0.14 + cloud * 1.22), 0, 1);
      const k = (y * size + x) * 4;
      d[k] = r;
      d[k + 1] = g;
      d[k + 2] = b;
      d[k + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/* Seven Pure Lights: luminous hues for dark obsidian + vibrant crisp pigment wisps for sunlit paper */
const SEVEN_LIGHTS: Array<{
  r: number; g: number; b: number;
  lr: number; lg: number; lb: number;
  spawnDelay: number;
}> = [
  { r: 232, g: 194, b: 108, lr: 218, lg: 158, lb: 48,  spawnDelay: 0.0 },   // 0: Gold / Honey Ochre
  { r: 204, g: 88,  b: 84,  lr: 208, lg: 98,  lb: 88,  spawnDelay: 2.2 },   // 1: Crimson / Vermilion
  { r: 218, g: 136, b: 72,  lr: 220, lg: 126, lb: 58,  spawnDelay: 4.5 },   // 2: Amber / Terracotta
  { r: 88,  g: 178, b: 138, lr: 64,  lg: 158, lb: 124, spawnDelay: 6.8 },   // 3: Jade / Celadon
  { r: 88,  g: 150, b: 212, lr: 68,  lg: 132, lb: 196, spawnDelay: 9.1 },   // 4: Cerulean / Cobalt Sky
  { r: 120, g: 112, b: 204, lr: 104, lg: 96,  lb: 186, spawnDelay: 11.4 },  // 5: Indigo / Iris
  { r: 168, g: 112, b: 204, lr: 156, lg: 98,  lb: 182, spawnDelay: 13.7 },  // 6: Violet / Wisteria
];

interface MistBank {
  bx: number;
  by: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
  ph: number;
  drift: number;
  rot: number;
  rotSpd: number;
  alpha: number;
  sprite: number;
}

interface PuffTrail {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpd: number;
  life: number;
  size: number;
  spriteIdx: 0 | 1;
}

interface WispLight {
  idx: number;
  r: number;
  g: number;
  b: number;
  lr: number;
  lg: number;
  lb: number;
  active: boolean;
  alpha: number;
  moodGain: number;
  spawnDelay: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  orbitRadius: number;
  orbitDir: 1 | -1;
  turnSeed: number;
  rotA: number;
  rotB: number;
  scale: number;
  distSincePuff: number;
  distSinceRipple: number;
  puffs: PuffTrail[];
  darkSprites: [HTMLCanvasElement, HTMLCanvasElement];
  lightSprites: [HTMLCanvasElement, HTMLCanvasElement];
}

interface Ripple {
  x: number;
  y: number;
  age: number;
  life: number;
  startR: number;
  maxR: number;
  r: number;
  g: number;
  b: number;
  strong: boolean;
}

interface Mote {
  x: number;
  y: number;
  r: number;
  vy: number;
  ph: number;
  a: number;
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const CHAPTER_WEIGHTS: Record<SectionChapter, number[]> = {
  hero:    [1.15, 0.90, 0.92, 0.85, 0.88, 0.90, 0.90],
  about:   [0.92, 0.34, 0.95, 0.28, 0.30, 0.30, 0.30],
  stack:   [0.34, 0.24, 0.26, 0.96, 0.98, 0.56, 0.32],
  work:    [0.44, 0.95, 0.38, 0.30, 0.42, 0.96, 0.62],
  contact: [1.02, 0.84, 0.88, 0.82, 0.86, 0.88, 0.92],
};

export function MobileAtmosphere({
  chapter = 'hero',
  theme = 'dark',
  haloControlRef,
}: MobileAtmosphereProps) {
  const cvRef = useRef<HTMLCanvasElement | null>(null);
  const chapterRef = useRef<SectionChapter>(chapter);
  const themeRef = useRef<MobileTheme>(theme);
  chapterRef.current = chapter;
  themeRef.current = theme;

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const reduce = prefersReducedMotion();
    const SCALE = 0.78;
    let cw = 1;
    let ch = 1;
    let iw = 1;
    let ih = 1;

    const darkMistSprites = [
      makeCloudSprite(17, 132, 138, 152, 152, 1.95),
      makeCloudSprite(43, 156, 150, 142, 152, 2.0),
      makeCloudSprite(79, 102, 110, 126, 152, 1.95),
    ];

    const lightMistSprites = [
      makeCloudSprite(17, 232, 212, 176, 152, 2.0),
      makeCloudSprite(43, 224, 214, 198, 152, 2.05),
      makeCloudSprite(79, 216, 204, 184, 152, 2.0),
    ];

    // Both Dark and Light get genuine swirling double-warped FBM cloud pairs (NOT flat radial circles!)
    const spriteSets = SEVEN_LIGHTS.map((lt, idx) => ({
      dark: [
        makeCloudSprite(210 + idx * 41, lt.r, lt.g, lt.b, 144, 2.02),
        makeCloudSprite(520 + idx * 67, lt.r, lt.g, lt.b, 144, 2.12),
      ] as [HTMLCanvasElement, HTMLCanvasElement],
      light: [
        makeCloudSprite(210 + idx * 41, lt.lr, lt.lg, lt.lb, 144, 2.25),
        makeCloudSprite(520 + idx * 67, lt.lr, lt.lg, lt.lb, 144, 2.65),
      ] as [HTMLCanvasElement, HTMLCanvasElement],
    }));

    const rng = createRNG(2028);
    let mistBanks: MistBank[] = [];
    let lights: WispLight[] = [];
    let motes: Mote[] = [];
    const ripples: Ripple[] = [];
    const resonanceCooldown = new Map<string, number>();

    let lastScrollY = window.scrollY;
    let scrollVel = 0;
    let maxScrollSeen = 0;
    let lastPulseSeq = haloControlRef?.current.pulseSeq ?? 0;
    let pulseBoost = 0;
    let wasTransitioning = false;
    let tapGoal: { x: number; y: number; timer: number } | null = null;

    const spawnFromEdge = (w: WispLight, seed: number) => {
      const side = Math.floor(seed) % 4;
      if (side === 0) { w.x = -20; w.y = ch * (0.10 + rng() * 0.45); w.heading = (rng() - 0.5) * 0.6; }
      else if (side === 1) { w.x = cw + 20; w.y = ch * (0.10 + rng() * 0.45); w.heading = Math.PI + (rng() - 0.5) * 0.6; }
      else if (side === 2) { w.x = cw * (0.2 + rng() * 0.6); w.y = -20; w.heading = Math.PI * 0.5 + (rng() - 0.5) * 0.6; }
      else { w.x = cw * (0.2 + rng() * 0.6); w.y = ch * 0.66; w.heading = -Math.PI * 0.5 + (rng() - 0.5) * 0.6; }
      w.active = true;
      w.alpha = 0;
      w.puffs.length = 0;
      w.distSincePuff = 0;
      w.distSinceRipple = 0;
    };

    const rebuild = () => {
      iw = Math.max(1, window.innerWidth);
      ih = Math.max(1, window.innerHeight);
      cw = cv.width = Math.max(1, Math.floor(iw * SCALE));
      ch = cv.height = Math.max(1, Math.floor(ih * SCALE));

      const haloR = Math.min(cw * 0.34, ch * 0.165);

      mistBanks = Array.from({ length: 18 }, (_, i) => {
        const bx = cw * (0.06 + rng() * 0.88);
        const by = ch * (0.08 + rng() * 0.82);
        const r = (0.30 + rng() * 0.24) * Math.max(cw, ch) * 0.65;
        return {
          bx,
          by,
          x: bx,
          y: by,
          rx: r,
          ry: r * (0.76 + rng() * 0.24),
          ph: rng() * Math.PI * 2,
          drift: 0.20 + rng() * 0.26,
          rot: rng() * Math.PI * 2,
          rotSpd: (rng() - 0.5) * 0.10,
          alpha: 0.065 + rng() * 0.06,
          sprite: i % 3,
        };
      });

      if (lights.length === 0) {
        const cx = cw * 0.5;
        const cy = ch * 0.305;
        lights = SEVEN_LIGHTS.map((lt, idx) => {
          const isFirst = idx === 0;
          return {
            idx,
            r: lt.r,
            g: lt.g,
            b: lt.b,
            lr: lt.lr,
            lg: lt.lg,
            lb: lt.lb,
            active: isFirst,
            alpha: isFirst ? 0.95 : 0,
            moodGain: isFirst ? 1.15 : 0.9,
            spawnDelay: lt.spawnDelay,
            x: isFirst ? cx + haloR : -24,
            y: isFirst ? cy : ch * 0.32,
            heading: Math.PI * 0.5,
            speed: 24 + (idx % 3) * 3.5,
            orbitRadius: haloR * (0.72 + (idx % 4) * 0.20),
            orbitDir: idx % 2 === 0 ? 1 : -1,
            turnSeed: idx * 2.17 + rng() * 4,
            rotA: rng() * Math.PI * 2,
            rotB: rng() * Math.PI * 2,
            scale: isFirst ? 1.15 : 0.88 + (idx % 3) * 0.11,
            distSincePuff: 0,
            distSinceRipple: 0,
            puffs: [],
            darkSprites: spriteSets[idx].dark,
            lightSprites: spriteSets[idx].light,
          };
        });
      }

      motes = Array.from({ length: 14 }, () => ({
        x: rng() * cw,
        y: rng() * ch,
        r: 0.5 + rng() * 0.75,
        vy: 2.6 + rng() * 5.2,
        ph: rng() * Math.PI * 2,
        a: 0.10 + rng() * 0.16,
      }));
    };
    rebuild();

    const spawnRipple = (
      x: number,
      y: number,
      startR: number,
      maxR: number,
      r: number,
      g: number,
      b: number,
      strong = false
    ) => {
      if (ripples.length > 24) ripples.shift();
      ripples.push({ x, y, age: 0, life: strong ? 2.15 : 1.9, startR, maxR, r, g, b, strong });
    };

    const onPointerDown = (e: PointerEvent) => {
      if (reduce) return;
      if ((e.target as Element | null)?.closest?.('a, button, input, .ed-sheet')) return;
      const px = e.clientX * SCALE;
      const py = e.clientY * SCALE;
      tapGoal = { x: px, y: py, timer: 2.4 };
      const isLight = themeRef.current === 'light';
      spawnRipple(
        px,
        py,
        4,
        112 * SCALE,
        isLight ? 196 : 218,
        isLight ? 148 : 192,
        isLight ? 56 : 138,
        true
      );
    };

    const onScroll = () => {
      const sy = window.scrollY;
      const dy = sy - lastScrollY;
      lastScrollY = sy;
      scrollVel = clamp(dy * 0.20, -14, 14);
      const maxS = Math.max(1, document.documentElement.scrollHeight - ih);
      maxScrollSeen = Math.max(maxScrollSeen, clamp(sy / maxS, 0, 1));
    };

    const onResize = () => {
      const nw = Math.max(1, window.innerWidth);
      if (Math.abs(nw - iw) < 4) return;
      rebuild();
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    let rafId = 0;
    let prev = performance.now();
    let t = 0;
    let elapsed = 0;

    const frame = (now: number) => {
      if (document.hidden) {
        prev = now;
        rafId = requestAnimationFrame(frame);
        return;
      }
      const rawDt = clamp((now - prev) * 0.001, 0.001, 0.05);
      prev = now;
      // Gently dilate time while View Transition washes over so wisps resume seamlessly with zero snap!
      const vtRunning = Boolean(document.documentElement.dataset.dawnAnim);
      const dt = vtRunning ? rawDt * 0.05 : rawDt;
      if (!reduce) {
        t += dt;
        elapsed += dt;
      }

      const activeChapter = chapterRef.current;
      const isLight = themeRef.current === 'light';
      const moodWeights = CHAPTER_WEIGHTS[activeChapter];
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - ih);
      const scrollProg = clamp(window.scrollY / maxScroll, 0, 1);
      const heroPresence = 1 - smoothstep(0.05, 0.26, scrollProg);
      const isContact = activeChapter === 'contact';
      const depthDim = isContact ? 0.56 : 0.42 + heroPresence * 0.58;

      if (wasTransitioning && !vtRunning && !reduce) {
        // Gentle settling ripple right as live water resumes after the wave clears
        const col = isLight ? [196, 146, 52] : [232, 198, 124];
        spawnRipple(cw * 0.5, ch * 0.305, 16, Math.min(cw, ch) * 0.48, col[0], col[1], col[2], true);
      }
      wasTransitioning = vtRunning;

      scrollVel *= Math.exp(-dt * 4.2);
      const scrollShiftY = scrollVel * 0.14;
      pulseBoost *= Math.exp(-dt * 1.9);

      if (tapGoal) {
        tapGoal.timer -= dt;
        if (tapGoal.timer <= 0) tapGoal = null;
      }

      const cx = cw * 0.5;
      const cy = isContact ? ch * 0.62 : ch * 0.305;
      const haloR = Math.min(cw * 0.34, ch * 0.165);

      const hCtrl = haloControlRef?.current;
      const haloVel = hCtrl ? hCtrl.vel : 0;
      if (hCtrl && hCtrl.pulseSeq !== lastPulseSeq) {
        lastPulseSeq = hCtrl.pulseSeq;
        pulseBoost = 1.0;
        const pCol = isLight ? [196, 146, 52] : [232, 198, 124];
        spawnRipple(cx, cy, haloR * 0.22, haloR * 1.55, pCol[0], pCol[1], pCol[2], true);
        spawnRipple(cx, cy, haloR * 0.50, haloR * 1.96, pCol[0], pCol[1], pCol[2], false);
        const nextSleep = lights.find((l) => !l.active);
        if (nextSleep) spawnFromEdge(nextSleep, nextSleep.idx * 1.7 + Math.floor(elapsed));
      }

      const unlockedByScroll = 1 + Math.floor(maxScrollSeen * 6.9);
      for (let i = 1; i < lights.length; i++) {
        const w = lights[i];
        if (!w.active && !reduce && (elapsed >= w.spawnDelay || i < unlockedByScroll || isContact)) {
          spawnFromEdge(w, i * 1.43 + Math.floor(elapsed));
        }
      }

      const activeList = lights.filter((w) => w.active);
      const vortexBoost = clamp(haloVel * 0.018, -3.4, 3.4);

      for (let i = 0; i < activeList.length; i++) {
        const w = activeList[i];
        w.alpha = Math.min(1, w.alpha + dt * 0.52);
        const targetGain = moodWeights[w.idx] ?? 0.7;
        w.moodGain += (targetGain - w.moodGain) * (1 - Math.exp(-dt * 1.6));

        const dxC = w.x - cx;
        const dyC = w.y - cy;
        const dC = Math.hypot(dxC, dyC) || 1;
        const uxC = dxC / dC;
        const uyC = dyC / dC;

        const nx = (w.x / cw) * Math.PI * 2;
        const ny = (w.y / ch) * Math.PI * 2;
        const flowAng =
          Math.sin(nx * 1.1 + t * 0.26 + w.turnSeed) * 1.5 +
          Math.cos(ny * 1.2 - t * 0.22 + w.turnSeed * 0.7) * 1.4;

        let desiredX = Math.cos(flowAng) * (1 - (heroPresence + (isContact ? 0.45 : 0)) * 0.5);
        let desiredY = Math.sin(flowAng) * (1 - (heroPresence + (isContact ? 0.45 : 0)) * 0.5);

        const gatherStrength = Math.max(heroPresence, isContact ? 0.52 : 0);
        if (gatherStrength > 0.02) {
          const dir = Math.abs(vortexBoost) > 0.25 ? Math.sign(vortexBoost) : w.orbitDir;
          const tangX = -uyC * dir;
          const tangY = uxC * dir;
          const ringR = isContact ? haloR * 1.18 : w.orbitRadius * (1 - pulseBoost * 0.26);
          const radialPull = clamp((ringR - dC) / Math.max(24, ringR), -1.4, 1.4);
          desiredX += (tangX * (1.3 + Math.abs(vortexBoost)) + uxC * radialPull * (1.1 + pulseBoost * 1.6)) * gatherStrength;
          desiredY += (tangY * (1.3 + Math.abs(vortexBoost)) + uyC * radialPull * (1.1 + pulseBoost * 1.6)) * gatherStrength;
        }

        const margin = 26;
        if (w.x < margin) desiredX += ((margin - w.x) / margin) * 2.0;
        if (w.x > cw - margin) desiredX -= ((w.x - (cw - margin)) / margin) * 2.0;
        if (w.y < margin) desiredY += ((margin - w.y) / margin) * 2.0;
        if (w.y > ch - margin) desiredY -= ((w.y - (ch - margin)) / margin) * 2.0;

        if (tapGoal) {
          const dxT = tapGoal.x - w.x;
          const dyT = tapGoal.y - w.y;
          const dT = Math.hypot(dxT, dyT);
          if (dT > 16 && dT < 175) {
            desiredX += (dxT / dT) * 1.8;
            desiredY += (dyT / dT) * 1.8;
          }
        }

        for (let j = i + 1; j < activeList.length; j++) {
          const o = activeList[j];
          const dx = o.x - w.x;
          const dy = o.y - w.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < 90) {
            const ux = dx / dist;
            const uy = dy / dist;
            const k = 1 - dist / 90;
            desiredX += -uy * w.orbitDir * k * 1.15;
            desiredY += ux * w.orbitDir * k * 1.15;
            if (dist < 32) {
              desiredX -= ux * (1 - dist / 32) * 1.5;
              desiredY -= uy * (1 - dist / 32) * 1.5;
            }
          }
        }

        const targetHeading = Math.atan2(desiredY, desiredX);
        const turnDiff = wrapAngle(targetHeading - w.heading);
        const turnRate = 2.0 + Math.abs(vortexBoost) * 1.4;
        w.heading = wrapAngle(w.heading + clamp(turnDiff, -turnRate * dt, turnRate * dt));

        const baseSpd = isContact ? 15 : 23;
        const targetSpd = baseSpd + Math.sin(t * 0.65 + w.turnSeed) * 6 + Math.abs(vortexBoost) * 24 + pulseBoost * 18 + (tapGoal ? 8 : 0);
        w.speed += (targetSpd - w.speed) * (1 - Math.exp(-dt * 3.0));

        const stepX = Math.cos(w.heading) * w.speed * dt;
        const stepY = Math.sin(w.heading) * w.speed * dt;
        const stepDist = Math.hypot(stepX, stepY);

        w.x += stepX;
        w.y += stepY;
        w.rotA += dt * (0.34 + Math.abs(vortexBoost) * 0.45) * w.orbitDir;
        w.rotB -= dt * 0.24 * w.orbitDir;

        w.distSincePuff += stepDist;
        if (!reduce && w.distSincePuff >= 7.0) {
          w.distSincePuff = 0;
          const perpAng = w.heading + Math.PI * 0.5;
          const sway = Math.sin(t * 1.6 + w.turnSeed) * 4.2;
          w.puffs.push({
            x: w.x,
            y: w.y,
            vx: Math.cos(perpAng) * sway,
            vy: Math.sin(perpAng) * sway - 2.5,
            rot: rng() * Math.PI * 2,
            rotSpd: (rng() - 0.5) * 0.45,
            life: 1.0,
            size: (24 + rng() * 12) * w.scale,
            spriteIdx: w.puffs.length % 2 === 0 ? 0 : 1,
          });
          if (w.puffs.length > 13) w.puffs.shift();
        }

        for (let k = w.puffs.length - 1; k >= 0; k--) {
          const p = w.puffs[k];
          p.x += p.vx * dt;
          p.y += p.vy * dt - scrollShiftY;
          p.rot += p.rotSpd * dt;
          p.size += dt * 9.5;
          p.life -= dt * 0.40;
          if (p.life <= 0) w.puffs.splice(k, 1);
        }

        w.distSinceRipple += stepDist;
        if (!reduce && w.distSinceRipple >= 30) {
          w.distSinceRipple = 0;
          spawnRipple(
            w.x,
            w.y,
            4,
            54 * SCALE * w.scale,
            isLight ? w.lr : w.r,
            isLight ? w.lg : w.g,
            isLight ? w.lb : w.b,
            false
          );
        }
      }

      // --- RENDER ---
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, cw, ch);

      const bgGlow = ctx.createRadialGradient(cx, cy, haloR * 0.10, cx, cy, Math.max(cw, ch) * 0.85);
      if (isLight) {
        bgGlow.addColorStop(0, `rgba(248, 214, 140, ${(0.22 * heroPresence + (isContact ? 0.24 : 0.08) + pulseBoost * 0.16).toFixed(3)})`);
        bgGlow.addColorStop(0.45, `rgba(242, 224, 190, ${(0.18 * heroPresence).toFixed(3)})`);
        bgGlow.addColorStop(1, 'rgba(245, 240, 230, 0)');
      } else if (activeChapter === 'stack') {
        bgGlow.addColorStop(0, 'rgba(88, 150, 198, 0.065)');
        bgGlow.addColorStop(0.55, 'rgba(22, 24, 30, 0.04)');
        bgGlow.addColorStop(1, 'rgba(10, 10, 12, 0)');
      } else if (activeChapter === 'work') {
        bgGlow.addColorStop(0, 'rgba(136, 98, 168, 0.065)');
        bgGlow.addColorStop(0.55, 'rgba(22, 24, 30, 0.04)');
        bgGlow.addColorStop(1, 'rgba(10, 10, 12, 0)');
      } else {
        bgGlow.addColorStop(0, `rgba(216, 184, 122, ${(0.075 * heroPresence + (isContact ? 0.055 : 0.02) + pulseBoost * 0.12).toFixed(3)})`);
        bgGlow.addColorStop(0.55, 'rgba(22, 24, 30, 0.04)');
        bgGlow.addColorStop(1, 'rgba(10, 10, 12, 0)');
      }
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, cw, ch);

      const mistSet = isLight ? lightMistSprites : darkMistSprites;
      for (let i = 0; i < mistBanks.length; i++) {
        const mb = mistBanks[i];
        mb.x = mb.bx + Math.cos(t * mb.drift + mb.ph) * 14;
        mb.y = mb.by + Math.sin(t * mb.drift * 0.72 + mb.ph) * 9 - scrollVel * 0.14;
        mb.rot += mb.rotSpd * dt;
        const a = mb.alpha * (0.35 + heroPresence * 0.75) * (isLight ? 0.90 : 1);
        if (a <= 0.006) continue;
        ctx.save();
        ctx.translate(mb.x, mb.y);
        ctx.rotate(mb.rot);
        ctx.globalAlpha = a;
        ctx.drawImage(mistSet[mb.sprite], -mb.rx, -mb.ry, mb.rx * 2, mb.ry * 2);
        ctx.restore();
      }

      // Synced concentric water ripples: full crisp pearl-tinted rings on Light Mode, dual-crescent on Dark Mode
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.age += dt;
        if (rp.age >= rp.life) {
          ripples.splice(i, 1);
          continue;
        }
        const u = rp.age / rp.life;
        const fade = (1 - u) * (1 - u) * (0.35 + heroPresence * 0.65);
        rp.y -= scrollShiftY;

        for (let ring = 0; ring < 2; ring++) {
          const delay = ring * 0.18;
          if (u < delay) continue;
          const ru = clamp((u - delay) / (1 - delay), 0, 1);
          const rad = rp.startR + (rp.maxR - rp.startR) * Math.pow(ru, 0.88);
          const baseA = fade * (rp.strong ? (ring === 0 ? 0.34 : 0.18) : (ring === 0 ? 0.22 : 0.11));

          if (isLight) {
            // Crisp clean full circular caustic ring (NO broken dark C-stains on paper!)
            ctx.lineWidth = ring === 0 ? 0.95 : 0.65;
            ctx.strokeStyle = `rgba(${rp.r}, ${rp.g}, ${rp.b}, ${(baseA * 0.62).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
            ctx.stroke();

            ctx.lineWidth = 0.6;
            ctx.strokeStyle = `rgba(255, 252, 244, ${(baseA * 0.72).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, Math.max(0.5, rad - 1.1), 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.lineWidth = ring === 0 ? 0.95 : 0.65;
            ctx.strokeStyle = `rgba(${rp.r}, ${rp.g}, ${rp.b}, ${(baseA * 0.92).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(rp.x, rp.y, rad, rad * 0.94, 0, Math.PI * 0.88, Math.PI * 1.82);
            ctx.stroke();

            ctx.strokeStyle = `rgba(210, 214, 224, ${(baseA * 0.42).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(rp.x, rp.y, rad, rad * 0.94, 0, -Math.PI * 0.08, Math.PI * 0.68);
            ctx.stroke();
          }
        }
      }

      // Same intricate swirling FBM wisp clouds in BOTH Dark (`screen`) and Light (`source-over`)!
      ctx.save();
      ctx.globalCompositeOperation = isLight ? 'source-over' : 'screen';
      const cloudBoost = isLight ? 0.96 : 1.0;

      for (let i = 0; i < activeList.length; i++) {
        const w = activeList[i];
        const baseA = w.alpha * depthDim * w.moodGain * cloudBoost * (1 + pulseBoost * 0.26);
        if (baseA <= 0.02) continue;
        const spr = isLight ? w.lightSprites : w.darkSprites;

        // Billowing trailing wake puffs
        for (let k = 0; k < w.puffs.length; k++) {
          const p = w.puffs[k];
          const pa = clamp(p.life * p.life * (isLight ? 0.22 : 0.25) * baseA, 0, isLight ? 0.24 : 0.28);
          if (pa <= 0.008) continue;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = pa;
          ctx.drawImage(spr[p.spriteIdx], -p.size, -p.size, p.size * 2, p.size * 2);
          ctx.restore();
        }

        // Counter-rotating dual FBM cloud core for true organic wispy depth
        const breathe = 0.92 + Math.sin(t * 1.3 + w.turnSeed) * 0.08 + pulseBoost * 0.14;
        const rMain = 40 * w.scale * breathe;
        const rInner = 29 * w.scale * (1.05 - (breathe - 0.92));

        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(w.rotA);
        ctx.globalAlpha = clamp((isLight ? 0.64 : 0.56) * baseA, 0, isLight ? 0.68 : 0.62);
        ctx.drawImage(spr[0], -rMain, -rMain, rMain * 2, rMain * 2);
        ctx.restore();

        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(w.rotB);
        ctx.globalAlpha = clamp((isLight ? 0.52 : 0.36) * baseA, 0, isLight ? 0.58 : 0.42);
        ctx.drawImage(spr[1], -rInner, -rInner, rInner * 2, rInner * 2);
        if (isLight) {
          // A narrow vein of pigment keeps the moving core distinct on ivory.
          ctx.drawImage(spr[0], -rInner * 0.65, -rInner * 0.22, rInner * 1.3, rInner * 0.44);
        }
        ctx.restore();
      }

      // Blended bloom when two Lights cross paths
      for (let i = 0; i < activeList.length; i++) {
        const a = activeList[i];
        for (let j = i + 1; j < activeList.length; j++) {
          const b = activeList[j];
          const dist = Math.hypot(b.x - a.x, b.y - a.y);
          if (dist < 88) {
            const strength = (1 - dist / 88) * Math.min(a.alpha * a.moodGain, b.alpha * b.moodGain) * depthDim * cloudBoost;
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            const rr = Math.round(((isLight ? a.lr : a.r) + (isLight ? b.lr : b.r)) * 0.5);
            const gg = Math.round(((isLight ? a.lg : a.g) + (isLight ? b.lg : b.g)) * 0.5);
            const bb = Math.round(((isLight ? a.lb : a.b) + (isLight ? b.lb : b.b)) * 0.5);
            const g = ctx.createRadialGradient(mx, my, 4, mx, my, 42);
            g.addColorStop(0, `rgba(${rr},${gg},${bb},${(strength * 0.18).toFixed(3)})`);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = 1;
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(mx, my, 42, 0, Math.PI * 2);
            ctx.fill();

            const key = `${a.idx}-${b.idx}`;
            const last = resonanceCooldown.get(key) || -99;
            if (!reduce && dist < 44 && elapsed - last > 3.6) {
              resonanceCooldown.set(key, elapsed);
              spawnRipple(mx, my, 4, 72 * SCALE, rr, gg, bb, true);
            }
          }
        }
      }
      ctx.restore();

      ctx.globalAlpha = 1;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.y -= m.vy * dt + scrollVel * 0.16;
        m.x += Math.sin(t * 0.5 + m.ph) * 3.0 * dt;
        if (m.y < -6) { m.y = ch + 6; m.x = rng() * cw; }
        if (m.y > ch + 6) m.y = -6;
        const tw = 0.6 + 0.4 * Math.sin(t * 1.4 + m.ph);
        ctx.fillStyle = isLight
          ? `rgba(176, 128, 44, ${(m.a * tw * (0.28 + heroPresence * 0.72)).toFixed(3)})`
          : `rgba(237, 228, 208, ${(m.a * tw * (0.28 + heroPresence * 0.72)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduce) rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [haloControlRef]);

  return <canvas ref={cvRef} className="mob-atmosphere" aria-hidden="true" />;
}
