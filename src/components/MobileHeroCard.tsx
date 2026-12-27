'use client';

import { useEffect, useRef } from 'react';
import { clamp, lerp, prefersReducedMotion } from '@/engine/shared/canvas-utils';
import { PROFILE } from '@/content/profile';

/**
 * Thick 3D Extruded Tarot Card (pure GPU CSS 3D, zero WebGL):
 * Front: THE FOOL (fool-back.webp) with floating parallax Kartikey Gupta plate
 * Back:  THE SEER (seer-front.webp)
 * Includes stacked antique-brass edge slices so tilting reveals genuine plaque thickness.
 */
export function MobileHeroCard() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const sheenFrontRef = useRef<HTMLDivElement | null>(null);
  const sheenBackRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    if (!stage || !card) return;

    const reduce = prefersReducedMotion();
    let visible = true;

    let rotY = 0;
    let targetY = 0;
    let velY = 0;
    let rotX = 0;
    let targetX = 0;
    let velX = 0;
    let lift = 0;

    let dragging = false;
    let intent: 'none' | 'grab' | 'scroll' = 'none';
    let pid: number | null = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastT = 0;
    let totalMove = 0;

    const releaseCapture = () => {
      if (pid === null) return;
      try {
        if (stage.hasPointerCapture(pid)) stage.releasePointerCapture(pid);
      } catch {
        /* ignore */
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      pid = e.pointerId;
      startX = lastX = e.clientX;
      startY = e.clientY;
      lastT = performance.now();
      totalMove = 0;
      intent = 'none';
      dragging = true;
      velY = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pid) return;
      const dxStart = e.clientX - startX;
      const dyStart = e.clientY - startY;
      totalMove = Math.max(totalMove, Math.hypot(dxStart, dyStart));

      if (intent === 'none') {
        if (Math.hypot(dxStart, dyStart) < 6) return;
        if (Math.abs(dyStart) > Math.abs(dxStart) * 1.18) {
          intent = 'scroll';
          dragging = false;
          pid = null;
          return;
        }
        intent = 'grab';
        try {
          stage.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }

      if (intent !== 'grab') return;
      if (e.cancelable) e.preventDefault();

      const now = performance.now();
      const dt = Math.max((now - lastT) * 0.001, 0.004);
      const dx = e.clientX - lastX;
      const dRotY = (dx / Math.max(stage.clientWidth, 220)) * 235;

      rotY += dRotY;
      targetY = rotY;
      velY = lerp(velY, clamp(dRotY / dt, -920, 920), 0.42);
      targetX = clamp((-dyStart / 180) * 20, -20, 20);
      lastX = e.clientX;
      lastT = now;
    };

    const endDrag = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pid) return;
      releaseCapture();
      const wasGrab = intent === 'grab';
      const wasTap = totalMove < 8 && intent === 'none';

      dragging = false;
      intent = 'none';
      pid = null;

      if (wasTap) {
        const base = Math.round(targetY / 180) * 180;
        targetY = base + 180;
        velY += 270;
        targetX = 0;
        return;
      }

      if (wasGrab) {
        const projected = rotY + velY * 0.22;
        targetY = Math.round(projected / 180) * 180;
        targetX = 0;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
        e.preventDefault();
        targetY = Math.round(targetY / 180) * 180 + 180;
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        targetY = Math.round(targetY / 180) * 180 - 180;
      }
    };

    stage.addEventListener('pointerdown', onPointerDown, { passive: true });
    stage.addEventListener('pointermove', onPointerMove, { passive: false });
    stage.addEventListener('pointerup', endDrag, { passive: true });
    stage.addEventListener('pointercancel', endDrag, { passive: true });
    stage.addEventListener('keydown', onKeyDown);

    const io = new IntersectionObserver(
      (entries) => {
        visible = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.01 }
    );
    io.observe(stage);

    let rafId = 0;
    let prev = performance.now();
    let t = 0;

    const frame = (now: number) => {
      if (!visible || document.hidden) {
        prev = now;
        rafId = requestAnimationFrame(frame);
        return;
      }
      const dt = clamp((now - prev) * 0.001, 0.001, 0.05);
      prev = now;
      if (!reduce) t += dt;

      // Richer 3D idle sway reveals genuine brass slab thickness & floating title parallax
      const idleY = !dragging && !reduce ? Math.sin(t * 0.68) * 6.0 : 0;
      const idleX = !dragging && !reduce ? Math.cos(t * 0.52) * 3.2 : 0;
      const idleFloat = !reduce ? Math.sin(t * 1.1) * 5.0 : 0;

      if (!dragging) {
        const springK = 19;
        const dampC = 6.8;
        velY += ((targetY - rotY) * springK - velY * dampC) * dt;
        rotY += velY * dt;
        velX += ((targetX - rotX) * 20 - velX * 7.5) * dt;
        rotX += velX * dt;
      } else {
        rotX += (targetX - rotX) * (1 - Math.exp(-dt * 14));
      }

      const targetLift = dragging && intent === 'grab' ? 1 : 0;
      lift += (targetLift - lift) * (1 - Math.exp(-dt * 12));

      const dispY = rotY + idleY;
      const dispX = rotX + idleX;
      const scale = 1 + lift * 0.036;
      const tz = lift * 22;

      card.style.transform = `translate3d(0, ${(idleFloat - lift * 7).toFixed(2)}px, ${tz.toFixed(1)}px) rotateX(${dispX.toFixed(2)}deg) rotateY(${dispY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;

      const sheenU = ((dispY % 360) + 540) % 360 - 180;
      const shiftX = clamp((sheenU / 90) * 44, -54, 54);
      const shiftY = clamp(-dispX * 1.9, -26, 26);
      const sheenAlpha = clamp(0.16 + Math.abs(Math.sin((dispY * Math.PI) / 180)) * 0.36, 0.16, 0.52);

      if (sheenFrontRef.current) {
        sheenFrontRef.current.style.transform = `translate3d(${shiftX.toFixed(1)}%, ${shiftY.toFixed(1)}%, 0)`;
        sheenFrontRef.current.style.opacity = sheenAlpha.toFixed(3);
      }
      if (sheenBackRef.current) {
        sheenBackRef.current.style.transform = `translate3d(${(-shiftX).toFixed(1)}%, ${shiftY.toFixed(1)}%, 0)`;
        sheenBackRef.current.style.opacity = sheenAlpha.toFixed(3);
      }

      if (shadowRef.current) {
        const sx = clamp(-Math.sin((dispY * Math.PI) / 180) * 24, -24, 24);
        const sScale = 0.68 + Math.abs(Math.cos((dispY * Math.PI) / 180)) * 0.32;
        shadowRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, 0, 0) scaleX(${sScale.toFixed(3)})`;
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', endDrag);
      stage.removeEventListener('pointercancel', endDrag);
      stage.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className="ml-card-stage"
      role="button"
      tabIndex={0}
      aria-label="Interactive tarot card: drag horizontally to spin or tap to flip between The Fool and The Seer"
    >
      <div className="ml-card-3d" ref={cardRef}>
        {/* Stacked antique-brass edge slices for real 3D plaque thickness */}
        <div className="ml-card-slab ml-card-slab-1" aria-hidden="true" />
        <div className="ml-card-slab ml-card-slab-2" aria-hidden="true" />
        <div className="ml-card-slab ml-card-slab-3" aria-hidden="true" />
        <div className="ml-card-slab ml-card-slab-4" aria-hidden="true" />

        {/* FRONT FACE: THE FOOL with elevated parallax title plate */}
        <div className="ml-card-face ml-card-front">
          <img
            src="/assets/fool-back.webp"
            alt="The Fool tarot card artwork"
            width={1024}
            height={1536}
            draggable={false}
            fetchPriority="high"
          />
          <div className="ml-card-scrim" aria-hidden="true" />
          <div className="ml-card-sheen" ref={sheenFrontRef} aria-hidden="true" />
        </div>
        <div className="ml-card-titleplate" aria-hidden="false">
          <h1>
            {PROFILE.firstName}
            <br />
            <em>{PROFILE.lastName}</em>
          </h1>
          <div className="ml-card-role">{PROFILE.role}</div>
        </div>

        {/* BACK FACE: THE SEER */}
        <div className="ml-card-face ml-card-back">
          <img
            src="/assets/seer-front.webp"
            alt="The Seer tarot card artwork"
            width={1024}
            height={1536}
            draggable={false}
          />
          <div className="ml-card-sheen" ref={sheenBackRef} aria-hidden="true" />
        </div>
      </div>

      {/* Grounded floating shadow */}
      <div className="ml-card-shadow" ref={shadowRef} aria-hidden="true" />
    </div>
  );
}
