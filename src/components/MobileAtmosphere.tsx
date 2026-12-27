'use client';

import { useEffect, useRef } from 'react';
import { clamp, createRNG, prefersReducedMotion, smoothstep } from '@/engine/shared/canvas-utils';

/**
 * Pure Gray Fog + Majestic Seven Pure Lights (LoTM), pure Canvas2D (~0.52x, zero WebGL, zero shadowBlur):
 * - Dense spring-puff Gray Fog frames the Hero card and gently thins below
 * - A whisper-soft foreground fog veil canvas drifts right across the card edges so it sits INSIDE the mist
 * - 7 isotropic, billowing domain-warped FBM vapor clouds (2 rotating sprites per Light, NO stretched ovals, NO dots!)
 * - True curl-like flow steering with capped angular turn rate so Lights weave, loop, and orbit smoothly
 * - Synchronized distance-based concentric ripples expanding straight from each Light's exact center (e.x, e.y)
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

/** Nearly isotropic billowing FBM smoke cloud (strong curl warp, zero linear stretching, zero hard center dot) */
function makeCloudSprite(
  seed: number,
  r: number,
  g: number,
  b: number,
  size = 160,
  softness = 1.95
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
      // Double-warped domain curl creates fluffy organic cathedral smoke lobes
      const wx = warp(u * 2.5 + 0.7, v * 2.5 + 1.4) - 0.5;
      const wy = warp(u * 2.5 + 4.3, v * 2.5 + 0.6) - 0.5;
      const n = fbm(u * 3.1 + wx * 1.65, v * 3.1 + wy * 1.65);
      const radial = Math.pow(clamp(1 - dist, 0, 1), softness);
      const cloud = Math.pow(clamp((n - 0.20) / 0.80, 0, 1), 1.24);
      const a = clamp(radial * (0.14 + cloud * 1.18), 0, 1);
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

/* Seven Pure Lights (Lord of the Mysteries spectral jewel-smoke hues) */
const SEVEN_LIGHTS: Array<{ r: number; g: number; b: number; spawnDelay: number }> = [
  { r: 238, g: 194, b: 98,  spawnDelay: 0.0 },   // Yellow Light (leads alone in Hero)
  { r: 214, g: 88,  b: 82,  spawnDelay: 3.4 },   // Red Light
  { r: 224, g: 138, b: 68,  spawnDelay: 6.8 },   // Orange Light
  { r: 92,  g: 186, b: 142, spawnDelay: 10.2 },  // Green Light
  { r: 92,  g: 158, b: 222, spawnDelay: 13.6 },  // Blue Light
  { r: 122, g: 114, b: 214, spawnDelay: 17.0 },  // Indigo Light
  { r: 176, g: 114, b: 214, spawnDelay: 20.4 },  // Violet Light
];

interface FogBank {
  bx: number;
  by: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rx: number;
  ry: number;
  ph: number;
  drift: number;
  rot: number;
  rotSpd: number;
  alpha: number;
  sprite: number;
  heroHeavy: boolean;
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
  active: boolean;
  alpha: number;
  spawnDelay: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  turnNoiseSeed: number;
  orbitDir: 1 | -1;
  rotA: number;
  rotB: number;
  scale: number;
  distSincePuff: number;
  distSinceRipple: number;
  puffs: PuffTrail[];
  sprites: [HTMLCanvasElement, HTMLCanvasElement];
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

interface VeilPuff {
  bx: number;
  by: number;
  r: number;
  ph: number;
  spd: number;
  rot: number;
  rotSpd: number;
  alpha: number;
  sprite: number;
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

export function MobileAtmosphere() {
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const veilRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const bgCv = bgRef.current;
    const veilCv = veilRef.current;
    if (!bgCv || !veilCv) return;
    const ctx = bgCv.getContext('2d');
    const vctx = veilCv.getContext('2d');
    if (!ctx || !vctx) return;

    const reduce = prefersReducedMotion();
    const SCALE = 0.52;
    const VSCALE = 0.36;
    let cw = 1;
    let ch = 1;
    let vcw = 1;
    let vch = 1;
    let iw = 1;
    let ih = 1;

    const fogSprites = [
      makeCloudSprite(17, 148, 156, 170, 160, 1.85),
      makeCloudSprite(43, 178, 174, 168, 160, 1.9),
      makeCloudSprite(79, 120, 130, 148, 160, 1.82),
    ];

    const lightSprites: Array<[HTMLCanvasElement, HTMLCanvasElement]> = SEVEN_LIGHTS.map((lt, idx) => [
      makeCloudSprite(210 + idx * 41, lt.r, lt.g, lt.b, 144, 2.0),
      makeCloudSprite(520 + idx * 67, lt.r, lt.g, lt.b, 144, 2.15),
    ]);

    const rng = createRNG(2027);
    let fogBanks: FogBank[] = [];
    let veilPuffs: VeilPuff[] = [];
    let lights: WispLight[] = [];
    let motes: Mote[] = [];
    const ripples: Ripple[] = [];
    const resonanceCooldown = new Map<string, number>();

    let lastScrollY = window.scrollY;
    let scrollVel = 0;
    let maxScrollSeen = 0;
    let tapGoal: { x: number; y: number; timer: number } | null = null;
    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false, decay: 0 };

    const spawnFromEdge = (w: WispLight, seed: number) => {
      const side = Math.floor(seed) % 4;
      if (side === 0) { w.x = -24; w.y = ch * (0.16 + rng() * 0.68); w.heading = (rng() - 0.5) * 0.7; }
      else if (side === 1) { w.x = cw + 24; w.y = ch * (0.16 + rng() * 0.68); w.heading = Math.PI + (rng() - 0.5) * 0.7; }
      else if (side === 2) { w.x = cw * (0.18 + rng() * 0.64); w.y = -24; w.heading = Math.PI * 0.5 + (rng() - 0.5) * 0.7; }
      else { w.x = cw * (0.18 + rng() * 0.64); w.y = ch + 24; w.heading = -Math.PI * 0.5 + (rng() - 0.5) * 0.7; }
      w.active = true;
      w.alpha = 0;
      w.puffs.length = 0;
      w.distSincePuff = 0;
      w.distSinceRipple = 0;
    };

    const rebuild = () => {
      iw = Math.max(1, window.innerWidth);
      ih = Math.max(1, window.innerHeight);
      cw = bgCv.width = Math.max(1, Math.floor(iw * SCALE));
      ch = bgCv.height = Math.max(1, Math.floor(ih * SCALE));
      vcw = veilCv.width = Math.max(1, Math.floor(iw * VSCALE));
      vch = veilCv.height = Math.max(1, Math.floor(ih * VSCALE));

      fogBanks = Array.from({ length: 48 }, (_, i) => {
        const heroHeavy = i < 28;
        const ringBand = i % 3;
        const bx = heroHeavy
          ? ringBand === 0
            ? cw * (-0.08 + rng() * 0.42)
            : ringBand === 1
            ? cw * (0.66 + rng() * 0.42)
            : cw * (0.14 + rng() * 0.72)
          : cw * (-0.12 + rng() * 1.24);
        const by = heroHeavy
          ? ringBand === 2
            ? i % 2 === 0
              ? ch * (-0.02 + rng() * 0.25)
              : ch * (0.74 + rng() * 0.28)
            : ch * (0.04 + rng() * 0.92)
          : ch * (0.02 + rng() * 0.96);

        const baseR = (heroHeavy ? 0.34 + rng() * 0.24 : 0.32 + rng() * 0.22) * Math.max(cw, ch) * 0.74;
        return {
          bx,
          by,
          x: bx,
          y: by,
          vx: 0,
          vy: 0,
          rx: baseR,
          ry: baseR * (0.76 + rng() * 0.26),
          ph: rng() * Math.PI * 2,
          drift: 0.22 + rng() * 0.28,
          rot: rng() * Math.PI * 2,
          rotSpd: (rng() - 0.5) * 0.14,
          alpha: heroHeavy ? 0.28 + rng() * 0.17 : 0.10 + rng() * 0.08,
          sprite: i % 3,
          heroHeavy,
        };
      });

      // Soft foreground veil drifting gently over the outer/lower edges of the Tarot card
      veilPuffs = [
        { bx: vcw * 0.12, by: vch * 0.72, r: Math.max(vcw, vch) * 0.36, ph: 0.4, spd: 0.30, rot: 0.2, rotSpd: 0.06, alpha: 0.24, sprite: 0 },
        { bx: vcw * 0.88, by: vch * 0.68, r: Math.max(vcw, vch) * 0.34, ph: 2.1, spd: 0.27, rot: 1.5, rotSpd: -0.05, alpha: 0.22, sprite: 1 },
        { bx: vcw * 0.52, by: vch * 0.80, r: Math.max(vcw, vch) * 0.30, ph: 4.0, spd: 0.34, rot: 2.8, rotSpd: 0.04, alpha: 0.16, sprite: 2 },
        { bx: vcw * 0.18, by: vch * 0.26, r: Math.max(vcw, vch) * 0.28, ph: 5.1, spd: 0.24, rot: 0.9, rotSpd: -0.04, alpha: 0.14, sprite: 1 },
        { bx: vcw * 0.84, by: vch * 0.28, r: Math.max(vcw, vch) * 0.27, ph: 1.6, spd: 0.28, rot: 3.6, rotSpd: 0.05, alpha: 0.13, sprite: 0 },
      ];

      if (lights.length === 0) {
        lights = SEVEN_LIGHTS.map((lt, idx) => {
          const isFirst = idx === 0;
          return {
            idx,
            r: lt.r,
            g: lt.g,
            b: lt.b,
            active: isFirst,
            alpha: isFirst ? 0.95 : 0,
            spawnDelay: lt.spawnDelay,
            x: isFirst ? cw * 0.22 : -30,
            y: isFirst ? ch * 0.24 : ch * 0.5,
            heading: 0.45,
            speed: 22 + (idx % 3) * 4,
            turnNoiseSeed: idx * 2.31 + rng() * 5,
            orbitDir: idx % 2 === 0 ? 1 : -1,
            rotA: rng() * Math.PI * 2,
            rotB: rng() * Math.PI * 2,
            scale: isFirst ? 1.15 : 0.92 + (idx % 3) * 0.12,
            distSincePuff: 0,
            distSinceRipple: 0,
            puffs: [],
            sprites: lightSprites[idx],
          };
        });
      }

      motes = Array.from({ length: 16 }, () => ({
        x: rng() * cw,
        y: rng() * ch,
        r: 0.55 + rng() * 0.85,
        vy: 3.0 + rng() * 6.0,
        ph: rng() * Math.PI * 2,
        a: 0.11 + rng() * 0.20,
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
      if (ripples.length > 26) ripples.shift();
      ripples.push({ x, y, age: 0, life: strong ? 2.0 : 1.75 + rng() * 0.35, startR, maxR, r, g, b, strong });
    };

    const onPointerDown = (e: PointerEvent) => {
      if (reduce) return;
      const px = e.clientX * SCALE;
      const py = e.clientY * SCALE;
      pointer.x = px;
      pointer.y = py;
      pointer.active = true;
      pointer.decay = 1.6;
      tapGoal = { x: px, y: py, timer: 2.2 };
      spawnRipple(px, py, 4, 118 * SCALE, 224, 198, 148, true);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reduce) return;
      const px = e.clientX * SCALE;
      const py = e.clientY * SCALE;
      if (pointer.active) {
        pointer.vx = clamp(px - pointer.x, -26, 26);
        pointer.vy = clamp(py - pointer.y, -26, 26);
      }
      pointer.x = px;
      pointer.y = py;
      pointer.active = true;
      pointer.decay = 0.65;
    };

    const onScroll = () => {
      const sy = window.scrollY;
      const dy = sy - lastScrollY;
      lastScrollY = sy;
      scrollVel = clamp(dy * 0.22, -16, 16);
      const maxS = Math.max(1, document.documentElement.scrollHeight - ih);
      maxScrollSeen = Math.max(maxScrollSeen, clamp(sy / maxS, 0, 1));
    };

    const onResize = () => {
      const nw = Math.max(1, window.innerWidth);
      if (Math.abs(nw - iw) < 4) return;
      rebuild();
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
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
      const dt = clamp((now - prev) * 0.001, 0.001, 0.05);
      prev = now;
      if (!reduce) {
        t += dt;
        elapsed += dt;
      }

      scrollVel *= Math.exp(-dt * 4.2);
      const scrollShiftY = scrollVel * 0.14;

      if (pointer.decay > 0) {
        pointer.decay -= dt;
        pointer.vx *= 0.86;
        pointer.vy *= 0.86;
        if (pointer.decay <= 0) pointer.active = false;
      }
      if (tapGoal) {
        tapGoal.timer -= dt;
        if (tapGoal.timer <= 0) tapGoal = null;
      }

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - ih);
      const scrollProg = clamp(window.scrollY / maxScroll, 0, 1);
      const heroFogFactor = 1 - smoothstep(0.06, 0.28, scrollProg);
      const depthDim = 0.56 + heroFogFactor * 0.44;

      const unlockedByScroll = 1 + Math.floor(maxScrollSeen * 6.9);
      for (let i = 1; i < lights.length; i++) {
        const w = lights[i];
        if (!w.active && !reduce && (elapsed >= w.spawnDelay || i < unlockedByScroll)) {
          spawnFromEdge(w, i * 1.47 + Math.floor(elapsed));
        }
      }

      const activeList = lights.filter((w) => w.active);

      // Update organic curl-flow motion for all active Seven Lights
      for (let i = 0; i < activeList.length; i++) {
        const w = activeList[i];
        w.alpha = Math.min(1, w.alpha + dt * 0.55);

        // Smooth 2D curl-like flow field so wisps weave, loop, and drift unpredictably
        const nx = (w.x / cw) * Math.PI * 2;
        const ny = (w.y / ch) * Math.PI * 2;
        const flowAng =
          Math.sin(nx * 1.15 + t * 0.28 + w.turnNoiseSeed) * 1.6 +
          Math.cos(ny * 1.25 - t * 0.24 + w.turnNoiseSeed * 0.7) * 1.5 +
          Math.sin(t * 0.42 + w.turnNoiseSeed) * 0.85;

        let desiredX = Math.cos(flowAng);
        let desiredY = Math.sin(flowAng);

        // Gentle curved return force if approaching edges (never hard bounces!)
        const margin = 32;
        if (w.x < margin) desiredX += ((margin - w.x) / margin) * 2.1;
        if (w.x > cw - margin) desiredX -= ((w.x - (cw - margin)) / margin) * 2.1;
        if (w.y < margin) desiredY += ((margin - w.y) / margin) * 2.1;
        if (w.y > ch - margin) desiredY -= ((w.y - (ch - margin)) / margin) * 2.1;

        // Soft tap beckon for closest clouds
        if (tapGoal) {
          const dxT = tapGoal.x - w.x;
          const dyT = tapGoal.y - w.y;
          const dT = Math.hypot(dxT, dyT);
          if (dT > 18 && dT < 165) {
            desiredX += (dxT / dT) * 1.4;
            desiredY += (dyT / dT) * 1.4;
          }
        }

        // Pairwise orbital swirling & soft separation between Spirits
        for (let j = i + 1; j < activeList.length; j++) {
          const o = activeList[j];
          const dx = o.x - w.x;
          const dy = o.y - w.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < 115) {
            const ux = dx / dist;
            const uy = dy / dist;
            const tx = -uy * w.orbitDir;
            const ty = ux * w.orbitDir;
            const k = 1 - dist / 115;
            desiredX += tx * k * 1.5;
            desiredY += ty * k * 1.5;
            if (dist < 42) {
              desiredX -= ux * (1 - dist / 42) * 1.8;
              desiredY -= uy * (1 - dist / 42) * 1.8;
            }
          }
        }

        const targetHeading = Math.atan2(desiredY, desiredX);
        const turnDiff = wrapAngle(targetHeading - w.heading);
        // Capped angular turn rate produces graceful wide sweeping curves
        w.heading = wrapAngle(w.heading + clamp(turnDiff, -1.95 * dt, 1.95 * dt));

        const targetSpd = 21 + Math.sin(t * 0.65 + w.turnNoiseSeed) * 8 + (tapGoal ? 4 : 0);
        w.speed += (targetSpd - w.speed) * (1 - Math.exp(-dt * 2.2));

        const stepX = Math.cos(w.heading) * w.speed * dt;
        const stepY = Math.sin(w.heading) * w.speed * dt;
        const stepDist = Math.hypot(stepX, stepY);

        w.x += stepX;
        w.y += stepY;
        w.rotA += dt * 0.34 * w.orbitDir;
        w.rotB -= dt * 0.26 * w.orbitDir;

        // Spawn trailing swirling cloud puffs as the Light travels
        w.distSincePuff += stepDist;
        if (!reduce && w.distSincePuff >= 7.5) {
          w.distSincePuff = 0;
          const perpAng = w.heading + Math.PI * 0.5;
          const sway = Math.sin(t * 1.8 + w.turnNoiseSeed) * 5.5;
          w.puffs.push({
            x: w.x,
            y: w.y,
            vx: Math.cos(perpAng) * sway,
            vy: Math.sin(perpAng) * sway - 4.5,
            rot: rng() * Math.PI * 2,
            rotSpd: (rng() - 0.5) * 0.52,
            life: 1.0,
            size: (28 + rng() * 14) * w.scale,
            spriteIdx: w.puffs.length % 2 === 0 ? 0 : 1,
          });
          if (w.puffs.length > 14) w.puffs.shift();
        }

        for (let k = w.puffs.length - 1; k >= 0; k--) {
          const p = w.puffs[k];
          p.x += p.vx * dt;
          p.y += p.vy * dt - scrollShiftY;
          p.rot += p.rotSpd * dt;
          p.size += dt * 11;
          p.life -= dt * 0.38;
          if (p.life <= 0) w.puffs.splice(k, 1);
        }

        // Exact distance-synced ripple radiating straight from the Light's center (w.x, w.y)
        w.distSinceRipple += stepDist;
        if (!reduce && w.distSinceRipple >= 26) {
          w.distSinceRipple = 0;
          spawnRipple(w.x, w.y, 4, 62 * SCALE * w.scale, w.r, w.g, w.b, false);
        }
      }

      // Update spring-puff Gray Fog parted by all active Lights & touch
      for (let i = 0; i < fogBanks.length; i++) {
        const pf = fogBanks[i];
        const driftX = Math.cos(t * pf.drift + pf.ph) * 16;
        const driftY = Math.sin(t * pf.drift * 0.7 + pf.ph) * 10 - scrollVel * 0.22;
        const homeX = pf.bx + driftX;
        const homeY = pf.by + driftY;
        pf.rot += pf.rotSpd * dt;

        for (let j = 0; j < activeList.length; j++) {
          const w = activeList[j];
          const dx = pf.x - w.x;
          const dy = pf.y - w.y;
          const dist = Math.hypot(dx, dy) || 1;
          const rad = 86;
          if (dist < rad) {
            const f = Math.pow(1 - dist / rad, 1.45);
            const nx = dx / dist;
            const ny = dy / dist;
            pf.vx += (nx * 145 - ny * w.speed * 1.1) * f * dt;
            pf.vy += (ny * 145 + nx * w.speed * 1.1) * f * dt;
          }
        }

        if (pointer.active) {
          const dx = pf.x - pointer.x;
          const dy = pf.y - pointer.y;
          const dist = Math.hypot(dx, dy) || 1;
          const rad = 92;
          if (dist < rad) {
            const f = Math.pow(1 - dist / rad, 1.55);
            pf.vx += ((dx / dist) * 170 + pointer.vx * 2.2) * f * dt;
            pf.vy += ((dy / dist) * 170 + pointer.vy * 2.2) * f * dt;
          }
        }

        pf.vx += (homeX - pf.x) * 2.1 * dt;
        pf.vy += (homeY - pf.y) * 2.1 * dt;
        pf.vx *= Math.exp(-dt * 2.6);
        pf.vy *= Math.exp(-dt * 2.6);
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
      }

      // --- RENDER BACKGROUND CANVAS ---
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, cw, ch);

      const bgGrad = ctx.createRadialGradient(cw * 0.30, ch * 0.14, cw * 0.04, cw * 0.5, ch * 0.45, Math.max(cw, ch) * 0.96);
      bgGrad.addColorStop(0, 'rgba(196, 162, 102, 0.11)');
      bgGrad.addColorStop(0.45, 'rgba(42, 46, 56, 0.09)');
      bgGrad.addColorStop(1, 'rgba(6, 7, 10, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      // 1. Dense Gray Fog banks (rotated organically so zero repetition)
      for (let i = 0; i < fogBanks.length; i++) {
        const pf = fogBanks[i];
        const a = pf.heroHeavy ? pf.alpha * (0.16 + heroFogFactor * 0.98) : pf.alpha * (0.36 + heroFogFactor * 0.54);
        if (a <= 0.01) continue;
        ctx.save();
        ctx.translate(pf.x, pf.y);
        ctx.rotate(pf.rot);
        ctx.globalAlpha = a;
        ctx.drawImage(fogSprites[pf.sprite], -pf.rx, -pf.ry, pf.rx * 2, pf.ry * 2);
        ctx.restore();
      }

      // 2. Synced ripples expanding from exact Light origins (same scrollShiftY delta!)
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.age += dt;
        if (rp.age >= rp.life) {
          ripples.splice(i, 1);
          continue;
        }
        const u = rp.age / rp.life;
        const ease = 1 - Math.pow(1 - u, 2.1);
        const fade = (1 - u) * (1 - u);
        rp.y -= scrollShiftY;

        for (let ring = 0; ring < 2; ring++) {
          const delay = ring * 0.18;
          if (u < delay) continue;
          const ru = clamp((u - delay) / (1 - delay), 0, 1);
          const rad = rp.startR + (rp.maxR - rp.startR) * Math.pow(ru, 0.88);
          const baseA = fade * (rp.strong ? (ring === 0 ? 0.36 : 0.19) : (ring === 0 ? 0.24 : 0.12));

          ctx.lineWidth = ring === 0 ? 1.25 : 0.85;
          ctx.strokeStyle = `rgba(4, 5, 8, ${(baseA * 0.58).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rad * 0.96, rad * 0.91, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.lineWidth = ring === 0 ? 1.1 : 0.72;
          ctx.strokeStyle = `rgba(${rp.r}, ${rp.g}, ${rp.b}, ${(baseA * 0.92).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rad, rad * 0.94, 0, Math.PI * 0.88, Math.PI * 1.82);
          ctx.stroke();

          ctx.strokeStyle = `rgba(182, 198, 218, ${(baseA * 0.50).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rad, rad * 0.94, 0, -Math.PI * 0.08, Math.PI * 0.68);
          ctx.stroke();
        }
        void ease;
      }

      // 3. Majestic isotropic swirling Seven Pure Lights (rich foggy aurora clouds, zero harsh dots)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < activeList.length; i++) {
        const w = activeList[i];
        const baseA = w.alpha * depthDim;

        // Expanding, rotating billowing wake puffs
        for (let k = 0; k < w.puffs.length; k++) {
          const p = w.puffs[k];
          const pa = clamp(p.life * p.life * 0.28 * baseA, 0, 0.30);
          if (pa <= 0.008) continue;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = pa;
          ctx.drawImage(w.sprites[p.spriteIdx], -p.size, -p.size, p.size * 2, p.size * 2);
          ctx.restore();
        }

        // Counter-rotating dual smoke core for organic 3D billowing motion
        const breathe = 0.90 + Math.sin(t * 1.35 + w.turnNoiseSeed) * 0.10;
        const rMain = 46 * w.scale * breathe;
        const rInner = 34 * w.scale * (1.06 - (breathe - 0.90));

        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(w.rotA);
        ctx.globalAlpha = clamp(0.54 * baseA, 0, 0.56);
        ctx.drawImage(w.sprites[0], -rMain, -rMain, rMain * 2, rMain * 2);
        ctx.restore();

        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(w.rotB);
        ctx.globalAlpha = clamp(0.36 * baseA, 0, 0.38);
        ctx.drawImage(w.sprites[1], -rInner, -rInner, rInner * 2, rInner * 2);
        ctx.restore();
      }

      // Soft blended atmospheric bloom when two Spirit Lights swirl close
      for (let i = 0; i < activeList.length; i++) {
        const a = activeList[i];
        for (let j = i + 1; j < activeList.length; j++) {
          const b = activeList[j];
          const dist = Math.hypot(b.x - a.x, b.y - a.y);
          if (dist < 100) {
            const strength = (1 - dist / 100) * Math.min(a.alpha, b.alpha) * depthDim;
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            const g = ctx.createRadialGradient(mx, my, 4, mx, my, 48);
            const rr = Math.round((a.r + b.r) * 0.5);
            const gg = Math.round((a.g + b.g) * 0.5);
            const bb = Math.round((a.b + b.b) * 0.5);
            g.addColorStop(0, `rgba(${rr},${gg},${bb},${(strength * 0.22).toFixed(3)})`);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = 1;
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(mx, my, 48, 0, Math.PI * 2);
            ctx.fill();

            const key = `${a.idx}-${b.idx}`;
            const last = resonanceCooldown.get(key) || -99;
            if (!reduce && dist < 48 && elapsed - last > 3.6) {
              resonanceCooldown.set(key, elapsed);
              spawnRipple(mx, my, 5, 84 * SCALE, rr, gg, bb, true);
            }
          }
        }
      }
      ctx.restore();

      // 4. Subtle dust motes
      ctx.globalAlpha = 1;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.y -= m.vy * dt + scrollVel * 0.22;
        m.x += Math.sin(t * 0.55 + m.ph) * 3.8 * dt;
        if (m.y < -8) { m.y = ch + 8; m.x = rng() * cw; }
        if (m.y > ch + 8) m.y = -8;
        const tw = 0.6 + 0.4 * Math.sin(t * 1.5 + m.ph);
        ctx.fillStyle = `rgba(240, 224, 192, ${(m.a * tw * heroFogFactor * 0.72 + 0.03).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // --- RENDER FOREGROUND CARD FOG VEIL (delicate drifting wisps sitting JUST in front of card edges!) ---
      vctx.clearRect(0, 0, vcw, vch);
      if (heroFogFactor > 0.02) {
        for (let i = 0; i < veilPuffs.length; i++) {
          const vp = veilPuffs[i];
          const dx = Math.cos(t * vp.spd + vp.ph) * 18;
          const dy = Math.sin(t * vp.spd * 0.72 + vp.ph) * 8;
          const rot = vp.rot + t * vp.rotSpd;
          vctx.save();
          vctx.translate(vp.bx + dx, vp.by + dy);
          vctx.rotate(rot);
          vctx.globalAlpha = vp.alpha * heroFogFactor;
          vctx.drawImage(fogSprites[vp.sprite], -vp.r, -vp.r, vp.r * 2, vp.r * 2);
          vctx.restore();
        }
      }

      if (!reduce) rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <>
      <canvas ref={bgRef} className="mob-atmosphere" aria-hidden="true" />
      <canvas ref={veilRef} className="mob-fog-veil" aria-hidden="true" />
    </>
  );
}
