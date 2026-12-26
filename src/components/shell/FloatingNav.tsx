'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { NAV_ITEMS, PROFILE } from '@/content/profile';
import { soundscape } from '@/engine/shared/soundscape';
import { subscribeScroll } from '@/engine/shared/scroll-coordinator';

export function FloatingNav() {
  const [visible, setVisible] = useState(false);
  const [activeId, setActiveId] = useState('sec-hero');
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    setSoundOn(soundscape.isEnabled());
    const unsubSound = soundscape.subscribe(setSoundOn);

    const unsubScroll = subscribeScroll(({ scrollY, vh, sections }) => {
      const heroM = sections['sec-hero'];
      const pastHero = heroM ? scrollY > heroM.height * 0.42 : scrollY > 360;
      setVisible((prev) => (prev === pastHero ? prev : pastHero));

      const probeY = scrollY + vh * 0.36;
      let current = 'sec-hero';
      for (const item of NAV_ITEMS) {
        const m = sections[item.id];
        if (!m) continue;
        if (m.top <= probeY && m.bottom > scrollY + vh * 0.14) {
          current = item.id;
        }
      }
      setActiveId((prev) => (prev === current ? prev : current));
    });

    return () => {
      unsubSound();
      unsubScroll();
    };
  }, []);

  return (
    <nav
      className={`portfolio-nav${visible ? ' visible' : ''}`}
      aria-label="Portfolio sections"
    >
      {NAV_ITEMS.map((item) => (
        <a
          key={item.id}
          href={item.href}
          className={activeId === item.id ? 'active' : undefined}
          onClick={() => soundscape.playBrassClick()}
        >
          {item.label}
        </a>
      ))}

      <span className="portfolio-nav-sep" aria-hidden="true" />

      <Link
        href="/world"
        className="nav-world"
        onClick={() => soundscape.playBrassClick()}
        title="Enter continuous 3D Estate World"
      >
        3D World ↗
      </Link>

      <a
        href={PROFILE.resumeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="nav-resume"
        onClick={() => soundscape.playBrassClick()}
        title="Open Resume (PDF)"
      >
        CV ↗
      </a>

      <button
        type="button"
        className={`portfolio-nav-btn sound-btn${soundOn ? ' sound-on' : ''}`}
        onClick={() => soundscape.toggle()}
        aria-pressed={soundOn}
        aria-label={soundOn ? 'Mute tactile soundscape' : 'Enable subtle tactile soundscape'}
        title={soundOn ? 'Tactile sound: On' : 'Tactile sound: Off'}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          {soundOn ? (
            <>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </>
          ) : (
            <>
              <line x1="22" y1="9" x2="16" y2="15" />
              <line x1="16" y1="9" x2="22" y2="15" />
            </>
          )}
        </svg>
      </button>
    </nav>
  );
}
