'use client';

import { useEffect, useRef } from 'react';
import { clamp, createRNG, prefersReducedMotion, smoothstep } from '@/engine/shared/canvas-utils';

/**
 * Quiet Obsidian Atmosphere & Seven Pure Lights Centerpiece (pure Canvas2D, ~0.52x, zero WebGL):
 * - Deep warm obsidian void with airy subtle mist (no heavy muddy gray wash)
 * - In the Hero, a delicate hairline eclipse halo anchors the upper open space while the
 *   Seven Pure Lights orbit, weave, and braid around it as isotropic billowing FBM vapor clouds
 * - Exact distance-synced concentric ripples radiate directly from each Light's center
 * - Smoothly calms & dims beneath reading sections so typography stays razor-sharp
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
  softness = 2.05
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
      const cloud = Math.pow(clamp((n - 0.20) / 0.80, 0, 1), 1.28);
      const a = clamp(radial * (0.12 + cloud * 1.18), 0, 1);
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

/* Seven Pure Lights (refined, muted jewel-smoke hues suited to obsidian) */
const SEVEN_LIGHTS: Array<{ r: number; g: number; b: number; spawnDelay: number }> = [
  { r: 232, g: 194, b: 108, spawnDelay: 0.0 },   // Gold (leads immediately in the Hero halo)
  { r: 204, g: 88,  b: 84,  spawnDelay: 2.2 },   // Crimson
  { r: 218, g: 136, b: 72,  spawnDelay: 4.5 },   // Amber
  { r: 88,  g: 178, b: 138, spawnDelay: 6.8 },   // Jade
  { r: 88,  g: 150, b: 212, spawnDelay: 9.1 },   // Cerulean
  { r: 120, g: 112, b: 204, spawnDelay: 11.4 },  // Indigo
  { r: 168, g: 112, b: 204, spawnDelay: 13.7 },  // Violet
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
  active: boolean;
  alpha: number;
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
  const cvRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const reduce = prefersReducedMotion();
    const SCALE = 0.54;
    let cw = 1;
    let ch = 1;
    let iw = 1;
    let ih = 1;

    const mistSprites = [
      makeCloudSprite(17, 132, 138, 152, 152, 1.95),
      makeCloudSprite(43, 156, 150, 142, 152, 2.0),
      makeCloudSprite(79, 102, 110, 126, 152, 1.95),
    ];

    const lightSprites: Array<[HTMLCanvasElement, HTMLCanvasElement]> = SEVEN_LIGHTS.map((lt, idx) => [
      makeCloudSprite(210 + idx * 41, lt.r, lt.g, lt.b, 144, 2.05),
      makeCloudSprite(520 + idx * 67, lt.r, lt.g, lt.b, 144, 2.15),
    ]);

    const rng = createRNG(2028);
    let mistBanks: MistBank[] = [];
    let lights: WispLight[] = [];
    let motes: Mote[] = [];
    const ripples: Ripple[] = [];
    const resonanceCooldown = new Map<string, number>();

    let lastScrollY = window.scrollY;
    let scrollVel = 0;
    let maxScrollSeen = 0;
    let tapGoal: { x: number; y: number; timer: number } | null = null;

    const spawnFromEdge = (w: WispLight, seed: number) => {
      const side = Math.floor(seed) % 4;
      if (side === 0) { w.x = -20; w.y = ch * (0.10 + rng() * 0.45); w.heading = (rng() - 0.5) * 0.6; }
      else if (side === 1) { w.x = cw + 20; w.y = ch * (0.10 + rng() * 0.45); w.heading = Math.PI + (rng() - 0.5) * 0.6; }
      else if (side === 2) { w.x = cw * (0.2 + rng() * 0.6); w.y = -20; w.heading = Math.PI * 0.5 + (rng() - 0.5) * 0.6; }
      else { w.x = cw * (0.2 + rng() * 0.6); w.y = ch * 0.62; w.heading = -Math.PI * 0.5 + (rng() - 0.5) * 0.6; }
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

      // Restrained, airy obsidian mist framing the centerpiece (no muddy gray wash)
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
        const cy = ch * 0.31;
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
            sprites: lightSprites[idx],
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
      if (ripples.length > 22) ripples.shift();
      ripples.push({ x, y, age: 0, life: strong ? 2.1 : 1.85, startR, maxR, r, g, b, strong });
    };

    const onPointerDown = (e: PointerEvent) => {
      if (reduce) return;
      const px = e.clientX * SCALE;
      const py = e.clientY * SCALE;
      tapGoal = { x: px, y: py, timer: 2.6 };
      spawnRipple(px, py, 4, 114 * SCALE, 218, 192, 138, true);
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
      const dt = clamp((now - prev) * 0.001, 0.001, 0.05);
      prev = now;
      if (!reduce) {
        t += dt;
        elapsed += dt;
      }

      scrollVel *= Math.exp(-dt * 4.2);
      const scrollShiftY = scrollVel * 0.14;
      if (tapGoal) {
        tapGoal.timer -= dt;
        if (tapGoal.timer <= 0) tapGoal = null;
      }

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - ih);
      const scrollProg = clamp(window.scrollY / maxScroll, 0, 1);
      // Strong serene presence in open Hero; quietly recedes behind reading columns below
      const heroPresence = 1 - smoothstep(0.05, 0.26, scrollProg);
      const depthDim = 0.28 + heroPresence * 0.72;

      const unlockedByScroll = 1 + Math.floor(maxScrollSeen * 6.9);
      for (let i = 1; i < lights.length; i++) {
        const w = lights[i];
        if (!w.active && !reduce && (elapsed >= w.spawnDelay || i < unlockedByScroll)) {
          spawnFromEdge(w, i * 1.43 + Math.floor(elapsed));
        }
      }

      const cx = cw * 0.5;
      const cy = ch * 0.305;
      const haloR = Math.min(cw * 0.34, ch * 0.165);
      const activeList = lights.filter((w) => w.active);

      for (let i = 0; i < activeList.length; i++) {
        const w = activeList[i];
        w.alpha = Math.min(1, w.alpha + dt * 0.52);

        // Orbital sculptural halo attraction inside the Hero, free curl-flow roaming below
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

        let desiredX = Math.cos(flowAng) * (1 - heroPresence * 0.55);
        let desiredY = Math.sin(flowAng) * (1 - heroPresence * 0.55);

        if (heroPresence > 0.02) {
          // Graceful elliptical ring weave centered right in the open sky above the headline
          const tangX = -uyC * w.orbitDir;
          const tangY = uxC * w.orbitDir;
          const radialPull = clamp((w.orbitRadius - dC) / Math.max(24, w.orbitRadius), -1.4, 1.4);
          desiredX += (tangX * 1.35 + uxC * radialPull * 1.15) * heroPresence;
          desiredY += (tangY * 1.35 + uyC * radialPull * 1.15) * heroPresence;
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
            desiredX += (-uy * w.orbitDir * k * 1.15);
            desiredY += (ux * w.orbitDir * k * 1.15);
            if (dist < 32) {
              desiredX -= ux * (1 - dist / 32) * 1.5;
              desiredY -= uy * (1 - dist / 32) * 1.5;
            }
          }
        }

        const targetHeading = Math.atan2(desiredY, desiredX);
        const turnDiff = wrapAngle(targetHeading - w.heading);
        w.heading = wrapAngle(w.heading + clamp(turnDiff, -2.0 * dt, 2.0 * dt));

        const targetSpd = 23 + Math.sin(t * 0.65 + w.turnSeed) * 6 + (tapGoal ? 8 : 0);
        w.speed += (targetSpd - w.speed) * (1 - Math.exp(-dt * 2.4));

        const stepX = Math.cos(w.heading) * w.speed * dt;
        const stepY = Math.sin(w.heading) * w.speed * dt;
        const stepDist = Math.hypot(stepX, stepY);

        w.x += stepX;
        w.y += stepY;
        w.rotA += dt * 0.34 * w.orbitDir;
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
          spawnRipple(w.x, w.y, 4, 54 * SCALE * w.scale, w.r, w.g, w.b, false);
        }
      }

      // --- RENDER ---
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, cw, ch);

      // Subtle warm-obsidian vignette centered behind the Hero halo
      const bgGlow = ctx.createRadialGradient(cx, cy, haloR * 0.12, cx, cy, Math.max(cw, ch) * 0.85);
      bgGlow.addColorStop(0, `rgba(216, 184, 122, ${(0.075 * heroPresence + 0.015).toFixed(3)})`);
      bgGlow.addColorStop(0.5, `rgba(28, 30, 38, ${(0.05 * heroPresence).toFixed(3)})`);
      bgGlow.addColorStop(1, 'rgba(10, 10, 12, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, cw, ch);

      // Airy whisper-soft mist banks
      for (let i = 0; i < mistBanks.length; i++) {
        const mb = mistBanks[i];
        mb.x = mb.bx + Math.cos(t * mb.drift + mb.ph) * 14;
        mb.y = mb.by + Math.sin(t * mb.drift * 0.72 + mb.ph) * 9 - scrollVel * 0.14;
        mb.rot += mb.rotSpd * dt;
        const a = mb.alpha * (0.35 + heroPresence * 0.75);
        if (a <= 0.006) continue;
        ctx.save();
        ctx.translate(mb.x, mb.y);
        ctx.rotate(mb.rot);
        ctx.globalAlpha = a;
        ctx.drawImage(mistSprites[mb.sprite], -mb.rx, -mb.ry, mb.rx * 2, mb.ry * 2);
        ctx.restore();
      }

      // Sculptural minimalist eclipse halo (delicate hairline instrument anchoring the centerpiece)
      if (heroPresence > 0.02) {
        const hA = heroPresence;
        ctx.save();
        ctx.translate(cx, cy);

        // Outer fine bone hairline ring
        ctx.strokeStyle = `rgba(237, 234, 227, ${(0.13 * hA).toFixed(3)})`;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(0, 0, haloR, 0, Math.PI * 2);
        ctx.stroke();

        // Inner slowly rotating brass arc segment (subtle eclipse motif)
        ctx.rotate(t * 0.07);
        ctx.strokeStyle = `rgba(216, 190, 136, ${(0.28 * hA).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(0, 0, haloR * 0.74, -Math.PI * 0.65, Math.PI * 0.25);
        ctx.stroke();

        ctx.strokeStyle = `rgba(237, 234, 227, ${(0.10 * hA).toFixed(3)})`;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.arc(0, 0, haloR * 0.74, Math.PI * 0.52, Math.PI * 1.12);
        ctx.stroke();

        // Minimal vertical registration hairline pointing quietly down toward the name
        ctx.rotate(-t * 0.07);
        ctx.strokeStyle = `rgba(216, 190, 136, ${(0.16 * hA).toFixed(3)})`;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(0, haloR + 6);
        ctx.lineTo(0, haloR + 28);
        ctx.stroke();
        ctx.restore();
      }

      // Synced concentric water ripples radiating from each Light center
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
          const baseA = fade * (rp.strong ? (ring === 0 ? 0.32 : 0.16) : (ring === 0 ? 0.20 : 0.10));

          ctx.lineWidth = ring === 0 ? 0.95 : 0.65;
          ctx.strokeStyle = `rgba(${rp.r}, ${rp.g}, ${rp.b}, ${(baseA * 0.9).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rad, rad * 0.94, 0, Math.PI * 0.88, Math.PI * 1.82);
          ctx.stroke();

          ctx.strokeStyle = `rgba(210, 214, 224, ${(baseA * 0.42).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rad, rad * 0.94, 0, -Math.PI * 0.08, Math.PI * 0.68);
          ctx.stroke();
        }
      }

      // Billowing isotropic Seven Pure Lights (layered screen vapor, zero harsh dots)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < activeList.length; i++) {
        const w = activeList[i];
        const baseA = w.alpha * depthDim;

        for (let k = 0; k < w.puffs.length; k++) {
          const p = w.puffs[k];
          const pa = clamp(p.life * p.life * 0.25 * baseA, 0, 0.28);
          if (pa <= 0.008) continue;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = pa;
          ctx.drawImage(w.sprites[p.spriteIdx], -p.size, -p.size, p.size * 2, p.size * 2);
          ctx.restore();
        }

        const breathe = 0.92 + Math.sin(t * 1.3 + w.turnSeed) * 0.08;
        const rMain = 40 * w.scale * breathe;
        const rInner = 29 * w.scale * (1.05 - (breathe - 0.92));

        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(w.rotA);
        ctx.globalAlpha = clamp(0.56 * baseA, 0, 0.58);
        ctx.drawImage(w.sprites[0], -rMain, -rMain, rMain * 2, rMain * 2);
        ctx.restore();

        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(w.rotB);
        ctx.globalAlpha = clamp(0.36 * baseA, 0, 0.38);
        ctx.drawImage(w.sprites[1], -rInner, -rInner, rInner * 2, rInner * 2);
        ctx.restore();
      }

      // Blended bloom when two Spirits cross paths
      for (let i = 0; i < activeList.length; i++) {
        const a = activeList[i];
        for (let j = i + 1; j < activeList.length; j++) {
          const b = activeList[j];
          const dist = Math.hypot(b.x - a.x, b.y - a.y);
          if (dist < 88) {
            const strength = (1 - dist / 88) * Math.min(a.alpha, b.alpha) * depthDim;
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            const rr = Math.round((a.r + b.r) * 0.5);
            const gg = Math.round((a.g + b.g) * 0.5);
            const bb = Math.round((a.b + b.b) * 0.5);
            const g = ctx.createRadialGradient(mx, my, 4, mx, my, 42);
            g.addColorStop(0, `rgba(${rr},${gg},${bb},${(strength * 0.22).toFixed(3)})`);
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

      // Quiet dust motes
      ctx.globalAlpha = 1;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.y -= m.vy * dt + scrollVel * 0.16;
        m.x += Math.sin(t * 0.5 + m.ph) * 3.0 * dt;
        if (m.y < -6) { m.y = ch + 6; m.x = rng() * cw; }
        if (m.y > ch + 6) m.y = -6;
        const tw = 0.6 + 0.4 * Math.sin(t * 1.4 + m.ph);
        ctx.fillStyle = `rgba(237, 228, 208, ${(m.a * tw * (0.28 + heroPresence * 0.72)).toFixed(3)})`;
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
  }, []);

  return <canvas ref={cvRef} className="mob-atmosphere" aria-hidden="true" />;
}
