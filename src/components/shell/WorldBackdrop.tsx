'use client';

import { useEffect, useRef } from 'react';
import { clamp, lerp, createRNG, prefersReducedMotion } from '@/engine/shared/canvas-utils';
import { subscribeScroll } from '@/engine/shared/scroll-coordinator';

/** Tiny 192x192 tactile film-grain tile to eliminate digital flat-black banding */
function buildGrainTileUrl(): string {
  const S = 192;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const rng = createRNG(8087);
  for (let i = 0; i < d.length; i += 4) {
    const v = 110 + ((rng() - 0.5) * 90) | 0;
    d[i] = v;
    d[i + 1] = v - 2;
    d[i + 2] = v - 6;
    d[i + 3] = 28;
  }
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL('image/png');
}

const CHAPTER_ORDER = ['sec-hero', 'sec-about', 'sec-tools', 'sec-projects', 'sec-contact'] as const;

// Single cinematic key-light anchor gliding naturally from room to room as you scroll:
// Hero eclipse -> About lantern -> Stack storm sky -> Projects folio lamp -> Contact mirror halo
const KEY_LIGHT_STOPS = [
  { x: 50, y: 38, r: 214, g: 192, b: 148, a: 0.14 },
  { x: 24, y: 26, r: 238, g: 168, b: 84, a: 0.22 },
  { x: 34, y: 20, r: 124, g: 168, b: 224, a: 0.20 },
  { x: 50, y: 56, r: 226, g: 154, b: 78, a: 0.22 },
  { x: 70, y: 50, r: 206, g: 216, b: 232, a: 0.18 },
];

export function WorldBackdrop() {
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const keyPoolRef = useRef<HTMLDivElement | null>(null);
  const grainRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const grainUrl = buildGrainTileUrl();
    if (grainRef.current && grainUrl) {
      grainRef.current.style.backgroundImage = `url("${grainUrl}")`;
    }

    const reduce = prefersReducedMotion();

    let lastKeyBg = '';
    const unsub = subscribeScroll(({ scrollY, vh, sections }) => {
      const probe = scrollY + vh * 0.48;

      let wSum = 0;
      let kx = 0, ky = 0, kr = 0, kg = 0, kb = 0, ka = 0;

      // Cross-fade the 5 distinct chiaroscuro room washes + interpolate one continuous key light!
      CHAPTER_ORDER.forEach((id, idx) => {
        const el = layerRefs.current[idx];
        const m = sections[id];
        let eased = 0;
        if (!m) {
          eased = idx === 0 ? 1 : 0;
        } else {
          const half = Math.max(m.height * 0.56, vh * 0.56);
          const dist = Math.abs(probe - m.center);
          const weight = clamp(1 - dist / (half + vh * 0.46), 0, 1);
          eased = weight * weight * (3 - 2 * weight);
        }
        if (el) el.style.opacity = eased.toFixed(3);

        const st = KEY_LIGHT_STOPS[idx];
        kx += st.x * eased;
        ky += st.y * eased;
        kr += st.r * eased;
        kg += st.g * eased;
        kb += st.b * eased;
        ka += st.a * eased;
        wSum += eased;
      });

      if (!reduce && keyPoolRef.current && wSum > 0.001) {
        const x = (kx / wSum).toFixed(1);
        const y = (ky / wSum).toFixed(1);
        const r = Math.round(kr / wSum);
        const g = Math.round(kg / wSum);
        const b = Math.round(kb / wSum);
        const a = clamp(ka / wSum, 0.08, 0.24).toFixed(2);
        const nextBg = `radial-gradient(ellipse 68% 60% at ${x}% ${y}%, rgba(${r},${g},${b},${a}) 0%, rgba(${r},${g},${b},${(parseFloat(a) * 0.28).toFixed(3)}) 44%, transparent 74%)`;
        if (nextBg !== lastKeyBg) {
          lastKeyBg = nextBg;
          const tx = ((kx / wSum - 50) * 0.6).toFixed(1);
          const ty = ((ky / wSum - 50) * 0.5).toFixed(1);
          keyPoolRef.current.style.background = nextBg;
          keyPoolRef.current.style.transform = `translate3d(${lerp(0, parseFloat(tx), 0.25).toFixed(1)}px, ${lerp(0, parseFloat(ty), 0.25).toFixed(1)}px, 0)`;
        }
      }
    });

    return () => {
      unsub();
    };
  }, []);

  return (
    <div className="world-backdrop" aria-hidden="true">
      {/* Five unmistakably distinct room lighting temperatures (zero concentric rings!) */}
      <div
        ref={(el) => { layerRefs.current[0] = el; }}
        className="world-wash world-wash-hero"
        style={{ opacity: 1 }}
      />
      <div
        ref={(el) => { layerRefs.current[1] = el; }}
        className="world-wash world-wash-about"
        style={{ opacity: 0 }}
      />
      <div
        ref={(el) => { layerRefs.current[2] = el; }}
        className="world-wash world-wash-tools"
        style={{ opacity: 0 }}
      />
      <div
        ref={(el) => { layerRefs.current[3] = el; }}
        className="world-wash world-wash-projects"
        style={{ opacity: 0 }}
      />
      <div
        ref={(el) => { layerRefs.current[4] = el; }}
        className="world-wash world-wash-contact"
        style={{ opacity: 0 }}
      />

      {/* Single continuous key-light pool gliding seamlessly across the entire night */}
      <div ref={keyPoolRef} className="world-key-pool" />

      {/* Subtle archival film grain */}
      <div ref={grainRef} className="world-grain" />

      {/* Deep cinematic edge vignette anchoring focus on the 3D artifacts */}
      <div className="world-vignette" />
    </div>
  );
}
