export const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}

export function createRNG(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

export async function loadFirstImage(
  candidates: readonly string[]
): Promise<{ img: HTMLImageElement; src: string } | null> {
  for (const src of candidates) {
    try {
      const img = await loadImage(src);
      return { img, src };
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isFinePointer(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: fine) and (hover: hover)').matches;
}

const fontCache = new Map<string, string>();

/**
 * Resolves a next/font/google CSS variable (e.g. '--font-cinzel') to its real
 * loaded font-family string for Canvas2D `ctx.font` and `document.fonts.load()`.
 */
export function getResolvedFont(cssVar: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const cached = fontCache.get(cssVar);
  if (cached) return cached;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
  const resolved = raw || fallback;
  fontCache.set(cssVar, resolved);
  return resolved;
}

