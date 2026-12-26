'use client';

import { useEffect, useRef, useState } from 'react';
import { NAV_ITEMS } from '@/content/profile';
import { soundscape } from '@/engine/shared/soundscape';
import { subscribeScroll } from '@/engine/shared/scroll-coordinator';

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

/**
 * Subtle right-edge gilt chapter spine with a rotating clockwise brass compass dial
 * binding all 5 distinct rooms into one cohesive study tour.
 */
export function ChapterSpine() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [visible, setVisible] = useState(false);
  const dialRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    return subscribeScroll(({ scrollY, vh, progress, sections }) => {
      const heroM = sections['sec-hero'];
      const pastHero = heroM ? scrollY > heroM.height * 0.25 : scrollY > 220;
      setVisible((prev) => (prev === pastHero ? prev : pastHero));

      const probe = scrollY + vh * 0.42;
      let current = 0;
      NAV_ITEMS.forEach((item, idx) => {
        const m = sections[item.id];
        if (!m) return;
        if (m.top <= probe && m.bottom > scrollY + vh * 0.14) {
          current = idx;
        }
      });
      setActiveIdx((prev) => (prev === current ? prev : current));

      if (dialRef.current) {
        dialRef.current.style.transform = `rotate(${(progress * 360).toFixed(1)}deg)`;
      }
    });
  }, []);

  return (
    <aside
      className={`chapter-spine${visible ? ' visible' : ''}`}
      aria-label="Chapter index"
    >
      <div className="chapter-compass" aria-hidden="true">
        <svg ref={dialRef} viewBox="0 0 40 40" width="32" height="32" fill="none">
          <circle cx="20" cy="20" r="17" stroke="rgba(200,169,106,0.34)" strokeWidth="1" />
          <circle cx="20" cy="20" r="13.5" stroke="rgba(200,169,106,0.22)" strokeWidth="0.8" strokeDasharray="2 3" />
          <polygon points="20,4 22.8,19 20,16 17.2,19" fill="#E4C889" />
          <polygon points="20,36 22,22 20,24 18,22" fill="rgba(200,169,106,0.4)" />
          <circle cx="20" cy="20" r="2.2" fill="#E4C889" />
        </svg>
      </div>
      <div className="chapter-spine-track" aria-hidden="true" />
      {NAV_ITEMS.map((item, idx) => (
        <a
          key={item.id}
          href={item.href}
          className={`chapter-node${idx === activeIdx ? ' active' : ''}`}
          aria-label={`Jump to ${item.label}`}
          onClick={() => soundscape.playBrassClick()}
        >
          <span className="chapter-label">
            {ROMAN[idx]} · {item.label}
          </span>
          <span className="chapter-diamond" aria-hidden="true" />
        </a>
      ))}
    </aside>
  );
}
