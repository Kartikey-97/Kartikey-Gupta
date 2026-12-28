'use client';

import { useEffect, useRef } from 'react';
import { isFinePointer, prefersReducedMotion } from '@/engine/shared/canvas-utils';

const INPUT_SEL = 'input, textarea, select';
const CLICK_SEL =
  'a, button, label, [role="button"], .quick-pill, .rune-chip, .black-emperor-egg, .can-click, .can-inspect';

export function LanternCursor() {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const auraRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const lanternEl = cursorRef.current;
    const auraEl = auraRef.current;
    if (!lanternEl || !auraEl || !isFinePointer()) return;

    const reduceMotion = prefersReducedMotion();
    const viewport = window.visualViewport;

    const lan = {
      x: -200,
      y: -200,
      tx: -200,
      ty: -200,
      swing: 0,
      swingVel: 0,
      active: false,
      rafId: 0,
      prevNow: 0,
    };

    const isGrabbing3D = () => {
      const cl = document.body.classList;
      return (
        cl.contains('card-grabbing') ||
        cl.contains('slate-grabbing') ||
        cl.contains('folio-grabbing') ||
        cl.contains('mirror-grabbing')
      );
    };

    const step = (now: number) => {
      lan.rafId = 0;
      if (!lan.active) return;

      const dt = Math.min(Math.max((now - lan.prevNow) * 0.001, 0.001), 0.05);
      lan.prevNow = now;

      const follow = reduceMotion ? 1 : 1 - Math.exp(-dt * 20);
      const prevX = lan.x;
      lan.x += (lan.tx - lan.x) * follow;
      lan.y += (lan.ty - lan.y) * follow;

      const vx = (lan.x - prevX) / dt;
      const targetSwing = reduceMotion ? 0 : Math.max(-22, Math.min(22, -vx * 0.017));
      lan.swingVel += (targetSwing - lan.swing) * 44 * dt;
      lan.swingVel *= Math.exp(-dt * 7.8);
      lan.swing += lan.swingVel * dt;

      // The viewport can move under a stationary pointer during a pinch or pan.
      // Project the screen position back into the scene on every viewport update.
      const invScale = 1 / (viewport?.scale || 1);
      const x = (viewport?.offsetLeft ?? 0) + lan.x * invScale;
      const y = (viewport?.offsetTop ?? 0) + lan.y * invScale;
      lanternEl.style.transform = `translate3d(${x - 15}px, ${y - 4}px, 0) scale(${invScale}) rotate(${lan.swing.toFixed(2)}deg)`;
      auraEl.style.transform = `translate3d(${x}px, ${y + 20 * invScale}px, 0) scale(${invScale})`;

      const grabbing = isGrabbing3D();
      lanternEl.classList.toggle('is-hidden', grabbing);
      auraEl.classList.toggle('is-hidden', grabbing);

      const settled =
        Math.abs(lan.tx - lan.x) < 0.12 &&
        Math.abs(lan.ty - lan.y) < 0.12 &&
        Math.abs(lan.swing) < 0.08 &&
        Math.abs(lan.swingVel) < 0.08 &&
        !grabbing;

      if (!settled) {
        lan.rafId = requestAnimationFrame(step);
      }
    };

    const wake = () => {
      if (!lan.rafId && lan.active) {
        lan.prevNow = performance.now();
        lan.rafId = requestAnimationFrame(step);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const scale = viewport?.scale || 1;
      lan.tx = (e.pageX - (viewport?.pageLeft ?? window.scrollX)) * scale;
      lan.ty = (e.pageY - (viewport?.pageTop ?? window.scrollY)) * scale;
      if (!lan.active) {
        lan.x = lan.tx;
        lan.y = lan.ty;
        document.body.classList.add('lantern-cursor-on');
        lan.active = true;
        lanternEl.classList.add('visible');
        auraEl.classList.add('visible');
      }

      const target = e.target as Element | null;
      const overInput = Boolean(target?.closest?.(INPUT_SEL));
      const overClick = !overInput && Boolean(target?.closest?.(CLICK_SEL));

      lanternEl.classList.toggle('is-dimmed', overInput);
      auraEl.classList.toggle('is-dimmed', overInput);
      lanternEl.classList.toggle('is-interactive', overClick);
      auraEl.classList.toggle('is-interactive', overClick);
      wake();
    };

    const onLeave = (e: PointerEvent) => {
      // Pinching ends with a pointerleave for each finger, even with the mouse inside.
      if (e.pointerType === 'touch') return;
      lan.active = false;
      document.body.classList.remove('lantern-cursor-on');
      lanternEl.classList.remove('visible');
      auraEl.classList.remove('visible');
      if (lan.rafId) {
        cancelAnimationFrame(lan.rafId);
        lan.rafId = 0;
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onMove, { passive: true });
    window.addEventListener('pointerup', wake, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    viewport?.addEventListener('resize', wake);
    viewport?.addEventListener('scroll', wake);

    return () => {
      document.body.classList.remove('lantern-cursor-on');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      window.removeEventListener('pointerup', wake);
      document.removeEventListener('pointerleave', onLeave);
      viewport?.removeEventListener('resize', wake);
      viewport?.removeEventListener('scroll', wake);
      if (lan.rafId) cancelAnimationFrame(lan.rafId);
    };
  }, []);

  return (
    <>
      <div ref={auraRef} className="global-lantern-aura" aria-hidden="true" />
      <div ref={cursorRef} className="global-lantern-cursor" aria-hidden="true">
        <svg viewBox="0 0 30 40" width="30" height="40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="globalEmberCore" cx="50%" cy="55%" r="50%">
              <stop offset="0%" stopColor="#FFF2C6" stopOpacity="0.96" />
              <stop offset="55%" stopColor="#E1A84E" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#C88B35" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="15" cy="4.2" r="2.4" stroke="#C8A96A" strokeWidth="1.2" />
          <path d="M10.5 11.5 C10.8 8.2 19.2 8.2 19.5 11.5 Z" fill="#2A2218" stroke="#C8A96A" strokeWidth="1.15" />
          <path d="M8.2 12.2 H21.8 L20.4 14 H9.6 Z" fill="#3B2E1E" stroke="#C8A96A" strokeWidth="1" />
          <path d="M10 14 L8.8 29.2 H21.2 L20 14 Z" fill="rgba(22, 18, 13, 0.72)" stroke="#C8A96A" strokeWidth="1.05" />
          <ellipse className="global-lantern-flame" cx="15" cy="22.5" rx="4.8" ry="6.2" fill="url(#globalEmberCore)" />
          <path
            className="global-lantern-flame"
            d="M15 18.2 C16.7 20.6 16.5 23.8 15 25 C13.5 23.8 13.3 20.6 15 18.2 Z"
            fill="#FFECC0"
          />
          <line x1="15" y1="14" x2="15" y2="29.2" stroke="#C8A96A" strokeWidth="0.7" strokeOpacity="0.7" />
          <line x1="9.4" y1="21.5" x2="20.6" y2="21.5" stroke="#C8A96A" strokeWidth="0.6" strokeOpacity="0.45" />
          <path d="M8 29.4 H22 L19.6 32.8 H10.4 Z" fill="#35291A" stroke="#C8A96A" strokeWidth="1.1" />
          <circle cx="15" cy="34.5" r="1.4" fill="#C8A96A" />
        </svg>
      </div>
    </>
  );
}
