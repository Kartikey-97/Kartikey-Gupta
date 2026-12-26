/**
 * Shared single-listener scroll & layout coordinator.
 * Avoids multiple scroll handlers and per-frame `getBoundingClientRect()` layout thrashing.
 */

export interface SectionMetrics {
  id: string;
  top: number;
  height: number;
  center: number;
  bottom: number;
}

export interface ScrollSnapshot {
  scrollY: number;
  vh: number;
  maxScroll: number;
  progress: number;
  sections: Record<string, SectionMetrics>;
}

type ScrollListener = (snap: ScrollSnapshot) => void;

const TRACKED_IDS = ['sec-hero', 'sec-about', 'sec-tools', 'sec-projects', 'sec-contact'];

const listeners = new Set<ScrollListener>();
let metricsCache: Record<string, SectionMetrics> = {};
let docHeight = 1;
let vh = 900;
let dirtyLayout = true;
let rafId = 0;
let started = false;
let ro: ResizeObserver | null = null;
let roTimer = 0;

function measureLayout(): void {
  if (typeof window === 'undefined') return;
  vh = Math.max(window.innerHeight, 1);
  docHeight = Math.max(document.documentElement.scrollHeight, vh);
  const sy = window.scrollY;
  const next: Record<string, SectionMetrics> = {};
  for (const id of TRACKED_IDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    const top = r.top + sy;
    const height = Math.max(r.height, 1);
    next[id] = { id, top, height, center: top + height * 0.5, bottom: top + height };
  }
  metricsCache = next;
  dirtyLayout = false;
}

function emit(): void {
  rafId = 0;
  if (dirtyLayout) measureLayout();
  const scrollY = window.scrollY;
  const maxScroll = Math.max(1, docHeight - vh);
  const snap: ScrollSnapshot = {
    scrollY,
    vh,
    maxScroll,
    progress: Math.min(1, Math.max(0, scrollY / maxScroll)),
    sections: metricsCache,
  };
  listeners.forEach((fn) => fn(snap));
}

function scheduleEmit(): void {
  if (!rafId) rafId = requestAnimationFrame(emit);
}

function onResize(): void {
  dirtyLayout = true;
  scheduleEmit();
}

function ensureStarted(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('scroll', scheduleEmit, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      window.clearTimeout(roTimer);
      roTimer = window.setTimeout(() => {
        dirtyLayout = true;
        scheduleEmit();
      }, 120);
    });
    ro.observe(document.body);
  }
  measureLayout();
}

export function invalidateScrollLayout(): void {
  dirtyLayout = true;
  if (started) scheduleEmit();
}

export function subscribeScroll(fn: ScrollListener): () => void {
  ensureStarted();
  listeners.add(fn);
  // Immediately deliver an initial snapshot
  if (dirtyLayout) measureLayout();
  const scrollY = window.scrollY;
  const maxScroll = Math.max(1, docHeight - vh);
  fn({
    scrollY,
    vh,
    maxScroll,
    progress: Math.min(1, Math.max(0, scrollY / maxScroll)),
    sections: metricsCache,
  });

  return () => {
    listeners.delete(fn);
  };
}
