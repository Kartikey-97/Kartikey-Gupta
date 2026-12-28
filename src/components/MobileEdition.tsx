'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import { useModalFocus } from '@/components/useModalFocus';
import { PROFILE } from '@/content/profile';
import { buildLiveDiaryDate } from '@/content/diary';
import { STACK_PILLARS } from '@/content/stack';
import { PROJECT_ARTIFACTS } from '@/content/projects';
import { MIRROR_API_ENDPOINT, QUICK_ASK_PILLS } from '@/content/mirror-knowledge';
import { soundscape } from '@/engine/shared/soundscape';
import { clamp, prefersReducedMotion } from '@/engine/shared/canvas-utils';
import { evaluateClientLayer0, evaluateLocalRAG } from '@/sections/contact/engine/layer0-router';
import {
  MobileAtmosphere,
  type HaloControlState,
  type MobileTheme,
  type SectionChapter,
} from './MobileAtmosphere';
import { MobileFogCurtain } from './MobileFogCurtain';
import { EditorialArrow } from './EditorialArrow';
import './mobile-edition.css';

type LensKey = 'failure' | 'refusal' | 'next';

interface Layer0Result {
  reply?: string;
  effect?: string;
  lore?: boolean;
  golden?: boolean;
}

const CHAPTER_LABELS: Record<SectionChapter, string> = {
  hero: '',
  about: 'About',
  stack: 'Stack',
  work: 'Selected Work',
  contact: 'Contact',
};

const TIMELINE_ITEMS = [
  {
    year: '2026',
    title: 'SWE Intern, Technoledge India',
    detail: 'Apr to Jun 2026 · Django & NLP Parser',
  },
  {
    year: '2026',
    title: "1st, Smart ABES Hackathon '26",
    detail: 'Top 25 InnovaHack · CodeChef 1615',
  },
  {
    year: '2028',
    title: 'B.Tech CSE, ABES Engg. College',
    detail: '8.05 CGPA · Expected Jun 2028',
  },
];

/* Plain-English 1-line project descriptions (no jargon or benchmark dumps when closed) */
const WORK_HOOKS: Record<string, string> = {
  phasesight: 'Measures machine vibration from plain camera video',
  manaksetu: 'Finds the exact safety standards required inside tender documents',
  cybermesh: 'Verifies every service request instead of trusting the internal network',
};

const THEME_STORAGE_KEY = 'kg-mobile-theme';

export function MobileEdition() {
  const [chapter, setChapter] = useState<SectionChapter>('hero');
  const [theme, setTheme] = useState<MobileTheme>('dark');
  const [wash, setWash] = useState<{ mode: 'dawn' | 'dusk'; x: number; y: number } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [haloOpacity, setHaloOpacity] = useState(1);
  const [openProjects, setOpenProjects] = useState<Record<string, boolean>>({});
  const [openPillar, setOpenPillar] = useState<string | null>(null);
  const [lenses, setLenses] = useState<Record<string, LensKey>>(() =>
    Object.fromEntries(PROJECT_ARTIFACTS.map((p) => [p.id, 'failure']))
  );
  const [folioStamp, setFolioStamp] = useState('');
  const [copied, setCopied] = useState(false);
  const [haloPulsing, setHaloPulsing] = useState(false);

  const [mirrorOpen, setMirrorOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [lastAsked, setLastAsked] = useState<string | null>(null);
  const [mirrorPending, setMirrorPending] = useState(false);
  const [mirrorText, setMirrorText] = useState(
    'Ask about my projects, engineering tradeoffs, tech stack, or internship availability.'
  );
  const [mirrorTone, setMirrorTone] = useState<'normal' | 'lore' | 'golden' | 'adam'>('normal');

  const haloControlRef = useRef<HaloControlState>({ angle: 0, vel: 0, pulseSeq: 0 });
  const haloSpinGroupRef = useRef<SVGGElement | null>(null);
  const skyRef = useRef<HTMLDivElement | null>(null);
  const washTimerRef = useRef<number | null>(null);
  const switchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setFolioStamp(buildLiveDiaryDate(new Date()).folioStamp.replace('FOLIO ENTRY · ', ''));
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') setTheme(saved);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const sy = window.scrollY;
      setScrolled(sy > 40);
      const fadeEnd = Math.max(240, window.innerHeight * 0.45);
      setHaloOpacity(Math.max(0, Math.min(1, 1 - sy / fadeEnd)));

      const probe = sy + window.innerHeight * 0.42;
      const contactEl = document.getElementById('contact');
      const workEl = document.getElementById('work');
      const stackEl = document.getElementById('stack');
      const aboutEl = document.getElementById('about');

      if (contactEl && contactEl.offsetTop <= probe) setChapter('contact');
      else if (workEl && workEl.offsetTop <= probe) setChapter('work');
      else if (stackEl && stackEl.offsetTop <= probe) setChapter('stack');
      else if (aboutEl && aboutEl.offsetTop <= probe) setChapter('about');
      else setChapter('hero');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // The section nodes mount after the browser's initial fragment lookup.
  useEffect(() => {
    const destination = document.getElementById(location.hash.slice(1));
    if (destination) destination.scrollIntoView({ behavior: 'instant' });
  }, []);

  // Drive crisp SVG halo rotation + inertia smoothly without React re-renders
  useEffect(() => {
    const reduce = prefersReducedMotion();
    let rafId = 0;
    let prev = performance.now();

    const tick = (now: number) => {
      if (document.hidden) {
        prev = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = clamp((now - prev) * 0.001, 0.001, 0.05);
      prev = now;
      const ctrl = haloControlRef.current;

      if (!reduce) {
        ctrl.angle += (5.2 + ctrl.vel) * dt;
        ctrl.vel *= Math.exp(-dt * 2.4);
      }
      if (haloSpinGroupRef.current) {
        haloSpinGroupRef.current.setAttribute(
          'transform',
          `rotate(${ctrl.angle.toFixed(2)} 120 120)`
        );
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Interactive sky gestures: horizontal drag spins halo + swirls wisps; tap rings a resonance pulse!
  useEffect(() => {
    const sky = skyRef.current;
    if (!sky) return;

    let dragging = false;
    let intent: 'none' | 'spin' | 'scroll' = 'none';
    let pid: number | null = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastT = 0;
    let moved = 0;

    const onDown = (e: PointerEvent) => {
      pid = e.pointerId;
      startX = lastX = e.clientX;
      startY = e.clientY;
      lastT = performance.now();
      moved = 0;
      intent = 'none';
      dragging = true;
    };

    const onMove = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pid) return;
      const dxStart = e.clientX - startX;
      const dyStart = e.clientY - startY;
      moved = Math.max(moved, Math.hypot(dxStart, dyStart));

      if (intent === 'none') {
        if (Math.hypot(dxStart, dyStart) < 6) return;
        if (Math.abs(dyStart) > Math.abs(dxStart) * 1.15) {
          intent = 'scroll';
          dragging = false;
          pid = null;
          return;
        }
        intent = 'spin';
      }

      if (intent !== 'spin') return;
      const now = performance.now();
      const dt = Math.max((now - lastT) * 0.001, 0.004);
      const dx = e.clientX - lastX;
      const dDeg = dx * 0.65;
      const ctrl = haloControlRef.current;
      ctrl.angle += dDeg;
      ctrl.vel = clamp(ctrl.vel * 0.55 + (dDeg / dt) * 0.45, -240, 240);
      lastX = e.clientX;
      lastT = now;
    };

    const onUp = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pid) return;
      const wasTap = moved < 10 && intent === 'none';
      dragging = false;
      intent = 'none';
      pid = null;

      if (wasTap) {
        soundscape.playBrassClick();
        haloControlRef.current.pulseSeq += 1;
        haloControlRef.current.vel += 62;
        setHaloPulsing(false);
        window.requestAnimationFrame(() => {
          setHaloPulsing(true);
          window.setTimeout(() => setHaloPulsing(false), 680);
        });
      }
    };

    sky.addEventListener('pointerdown', onDown, { passive: true });
    sky.addEventListener('pointermove', onMove, { passive: true });
    sky.addEventListener('pointerup', onUp, { passive: true });
    sky.addEventListener('pointercancel', onUp, { passive: true });
    return () => {
      sky.removeEventListener('pointerdown', onDown);
      sky.removeEventListener('pointermove', onMove);
      sky.removeEventListener('pointerup', onUp);
      sky.removeEventListener('pointercancel', onUp);
    };
  }, []);

  useEffect(() => {
    if (!mirrorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMirrorOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mirrorOpen]);

  useEffect(() => {
    return () => {
      if (washTimerRef.current) window.clearTimeout(washTimerRef.current);
      if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
    };
  }, []);

  // Continuous submerged water-wave theme transition starting straight from the Sun/Moon button:
  // Soft 110px feathered liquid mask + 3 Top-Layer water meniscus rings sweeping edge-to-edge (2.25s)
  // while wisps dilate softly so there is zero pause and zero sudden snap at completion.
  const toggleTheme = (e: MouseEvent<HTMLButtonElement>) => {
    soundscape.playBrassClick();
    const rect = e.currentTarget.getBoundingClientRect();
    const ox = Math.round(rect.left + rect.width * 0.5);
    const oy = Math.round(rect.top + rect.height * 0.5);
    const next: MobileTheme = theme === 'dark' ? 'light' : 'dark';
    const anim = next === 'light' ? 'dawn' : 'dusk';

    if (washTimerRef.current) window.clearTimeout(washTimerRef.current);
    if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);

    if (prefersReducedMotion()) {
      setTheme(next);
      try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* ignore */ }
      return;
    }

    // Add +150px beyond farthest corner so the soft feathered wave + trailing ripples exit smoothly
    const maxR =
      Math.ceil(
        Math.hypot(
          Math.max(ox, window.innerWidth - ox),
          Math.max(oy, window.innerHeight - oy)
        )
      ) + 150;
    const oxPct = (ox / Math.max(1, window.innerWidth)) * 100;
    const oyPct = (oy / Math.max(1, window.innerHeight)) * 100;

    document.documentElement.style.setProperty('--dawn-x', `${oxPct.toFixed(2)}%`);
    document.documentElement.style.setProperty('--dawn-y', `${oyPct.toFixed(2)}%`);
    document.documentElement.style.setProperty('--dawn-r', `${maxR}px`);

    haloControlRef.current.pulseSeq += 1;
    haloControlRef.current.vel += next === 'light' ? 68 : -68;

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };

    if (typeof docWithVT.startViewTransition === 'function') {
      document.documentElement.dataset.dawnAnim = anim;
      const vt = docWithVT.startViewTransition(() => {
        flushSync(() => {
          setTheme(next);
          setWash({ mode: anim, x: Number(oxPct.toFixed(2)), y: Number(oyPct.toFixed(2)) });
        });
      });
      try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* ignore */ }
      void vt.finished.finally(() => {
        delete document.documentElement.dataset.dawnAnim;
        setWash(null);
      });
      return;
    }

    // Fallback for browsers without View Transitions API
    setWash({ mode: anim, x: Number(oxPct.toFixed(2)), y: Number(oyPct.toFixed(2)) });
    switchTimerRef.current = window.setTimeout(() => {
      setTheme(next);
      try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* ignore */ }
    }, 520);
    washTimerRef.current = window.setTimeout(() => {
      setWash(null);
    }, 2400);
  };

  const toggleProject = (id: string) => {
    soundscape.playBrassClick();
    setOpenProjects((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setLens = (id: string, key: LensKey) => {
    soundscape.playBrassClick();
    setLenses((prev) => ({ ...prev, [id]: key }));
  };

  const dialogRef = useModalFocus(mirrorOpen);

  const handleCopyEmail = async () => {
    soundscape.playBrassClick();
    try {
      await navigator.clipboard.writeText(PROFILE.email);
    } catch {
      window.prompt('Copy email address', PROFILE.email);
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const askMirror = async (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned || mirrorPending) return;
    setQuestion('');
    setLastAsked(cleaned);
    setMirrorOpen(true);
    soundscape.playBrassClick();

    const layer0 = (evaluateClientLayer0 as (q: string, side: string) => Layer0Result | null)(
      cleaned,
      'left'
    );
    if (layer0 && layer0.reply) {
      setMirrorText(layer0.reply);
      setMirrorTone(
        layer0.golden ? 'golden' : layer0.effect?.startsWith('adam') ? 'adam' : layer0.lore ? 'lore' : 'normal'
      );
      if (layer0.effect === 'leodero' || layer0.effect === 'zap_screen') {
        soundscape.playThunder(true);
      }
      return;
    }

    setMirrorPending(true);
    setMirrorTone('normal');
    try {
      if (MIRROR_API_ENDPOINT) {
        const res = await fetch(MIRROR_API_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: cleaned }),
        });
        if (res.ok) {
          const data = (await res.json()) as { reply?: string };
          if (data.reply) {
            setMirrorText(data.reply);
            return;
          }
        }
      }
      const fallback = (evaluateLocalRAG as (q: string) => Layer0Result | null)(cleaned);
      setMirrorText(
        fallback?.reply || 'The mist is quiet. Try asking about PhaseSight, ManakSetu, or CyberMesh.'
      );
    } catch {
      const fallback = (evaluateLocalRAG as (q: string) => Layer0Result | null)(cleaned);
      setMirrorText(
        fallback?.reply || 'The mist is quiet. Try asking about PhaseSight, ManakSetu, or CyberMesh.'
      );
    } finally {
      setMirrorPending(false);
    }
  };

  const chapterLabel = CHAPTER_LABELS[chapter];

  return (
    <div className="ed-app" data-theme={theme}>
      <MobileFogCurtain ready />
      <MobileAtmosphere chapter={chapter} theme={theme} haloControlRef={haloControlRef} />

      {/* Top-Layer water-meniscus ripple host (renders procedural concentric rings ABOVE the theme wave!) */}
      {wash ? <div className={`ed-vt-ripples is-${wash.mode}`} aria-hidden="true" /> : null}

      {/* Top left stays empty on Hero; fades in active section name once scrolled */}
      <header className={`ed-topbar${scrolled ? ' is-scrolled' : ''}`}>
        <a
          href="#top"
          tabIndex={chapterLabel ? 0 : -1}
          className={`ed-wayfinder${chapterLabel ? ' is-visible' : ''}`}
          aria-label={chapterLabel ? `${chapterLabel}, scroll to top` : 'Back to top'}
        >
          {chapterLabel}
        </a>
        <nav className="ed-top-actions" aria-label="Quick actions">
          <button
            type="button"
            className="ed-theme-btn"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? (
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
                <circle cx="8" cy="8" r="3.1" />
                <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12.8 9.9A5.4 5.4 0 0 1 6.1 3.2a5.5 5.5 0 1 0 6.7 6.7z" />
              </svg>
            )}
          </button>
          <button type="button" className="ed-top-link" onClick={() => setMirrorOpen(true)}>
            Ask
          </button>
          <a
            href={PROFILE.resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ed-top-link ed-with-arrow"
          >
            <span>Resume</span>
            <EditorialArrow dir="ne" />
          </a>
        </nav>
      </header>

      <main className="ed-main">
        {/* 1. HERO: The Sky */}
        <section className="ed-hero">
          <div
            className={`ed-halo-layer${haloPulsing ? ' is-pulsing' : ''}`}
            style={{ opacity: haloOpacity }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 240 280" className="ed-halo-svg">
              <circle
                cx="120"
                cy="120"
                r="100"
                fill="none"
                className="ed-halo-outer"
                strokeWidth="0.9"
                vectorEffect="non-scaling-stroke"
              />
              {/* Fixed lunar dial, with seven markers turning alongside the lights. */}
              <g stroke="var(--accent)" fill="none">
                <circle cx="120" cy="120" r="94" opacity=".24" strokeWidth=".55" />
                {Array.from({ length: 60 }, (_, i) => (
                  <path
                    key={i}
                    transform={`rotate(${i * 6} 120 120)`}
                    d={i % 5 === 0 ? 'M120 26v6' : 'M120 26v2.5'}
                    opacity={i % 5 === 0 ? 0.62 : 0.32}
                    strokeWidth=".75"
                  />
                ))}
                <path d="M120 13l3 7-3 7-3-7Z M120 253l2.5 5-2.5 5-2.5-5Z" strokeWidth=".9" />
                <path d="M12 120h16 M212 120h16" opacity=".6" strokeWidth=".8" />
              </g>
              <g fill="var(--accent)">
                <path d="M118 93a27 27 0 1 0 27 34 24 24 0 1 1-27-34Z" opacity=".85" />
                <path d="M128 93Q129 111 141 112Q129 113 128 131Q127 113 115 112Q127 111 128 93Z" />
                <path d="M145 89l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" opacity=".7" />
                <circle cx="107" cy="113" r="1.25" />
                <circle cx="142" cy="144" r="1" />
              </g>
              <g ref={haloSpinGroupRef}>
                {Array.from({ length: 7 }, (_, i) => (
                  <path
                    key={i}
                    transform={`rotate(${(i * 360) / 7} 120 120)`}
                    d="M120 39l1.8 4-1.8 4-1.8-4Z"
                    fill="var(--accent)"
                    opacity=".75"
                  />
                ))}
                <path
                  d="M 178.9 75.3 A 74 74 0 0 0 75.3 61.1"
                  fill="none"
                  className="ed-halo-arc-main"
                  strokeWidth="1.05"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d="M 55.6 156.2 A 74 74 0 0 0 114.6 193.8"
                  fill="none"
                  className="ed-halo-arc-soft"
                  strokeWidth="0.8"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d="M 172.3 172.3 A 74 74 0 0 0 191.5 100.8"
                  fill="none"
                  className="ed-halo-arc-sub"
                  strokeWidth="0.9"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
              <line
                x1="120"
                y1="228"
                x2="120"
                y2="258"
                className="ed-halo-stem"
                strokeWidth="0.85"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>

          {/* Interactive gesture surface spanning the open Hero sky */}
          <div
            ref={skyRef}
            className="ed-hero-sky"
            aria-label="Interactive halo: tap to pulse wisps or drag horizontally to spin"
          />

          <div className="ed-hero-copy">
            <p className="ed-hero-eyebrow">Backend &amp; AI Systems · Open for internships</p>
            <h1 className="ed-hero-name">
              {PROFILE.firstName} <em>{PROFILE.lastName}</em>
            </h1>
            <p className="ed-hero-lead">
              I build deterministic backends, grounded RAG pipelines, and optical systems that surface uncertainty instead of hiding it.
            </p>
            <div className="ed-hero-links">
              <a href="#work" className="ed-text-link is-accent ed-with-arrow">
                <span>Selected Work</span>
                <EditorialArrow dir="down" />
              </a>
              <button
                type="button"
                className="ed-text-link"
                onClick={() => setMirrorOpen(true)}
              >
                Ask the Mirror
              </button>
              <a
                href={PROFILE.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ed-text-link ed-with-arrow"
              >
                <span>Resume</span>
                <EditorialArrow dir="ne" />
              </a>
            </div>
          </div>
        </section>

        {/* 2. ABOUT: The Statement & Vertical Timeline Spine */}
        <section className="ed-about" id="about">
          <div className="ed-chapter-cue">
            <span>About</span>
          </div>

          <blockquote className="ed-pullquote">
            I care most about the places software fails quietly: bad inputs, retrieval misses, tail latency, and weak trust boundaries.
          </blockquote>

          <div className="ed-prose">
            <p>
              I’m Kartikey, a Computer Science student at ABES Engineering College, graduating in 2028. At Technoledge India, I built a resume parser that uses page layout to keep multi-column documents in reading order.
            </p>
            <p>
              I’m looking for a backend or AI systems internship where I can work on search, APIs, and the infrastructure behind them.
            </p>
          </div>

          <ol className="ed-timeline" aria-label="Experience and education timeline">
            {TIMELINE_ITEMS.map((item) => (
              <li key={item.title} className="ed-tl-item">
                <span className="ed-num ed-tl-year">{item.year}</span>
                <div className="ed-tl-node" aria-hidden="true" />
                <div className="ed-tl-content">
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                </div>
              </li>
            ))}
          </ol>

          <div className="ed-sign">
            <span>Kartikey</span>
            {folioStamp ? <span className="ed-num">{folioStamp}</span> : null}
          </div>
        </section>

        {/* 3. STACK: The Specimen Index */}
        <section className="ed-stack" id="stack">
          <div className="ed-chapter-cue is-right">
            <span>Stack</span>
          </div>

          <div className="ed-spec-list">
            {STACK_PILLARS.map((pillar) => {
              const isOpen = openPillar === pillar.roman;
              const label =
                pillar.roman === 'I'
                  ? 'Languages'
                  : pillar.roman === 'II'
                  ? 'AI & ML'
                  : 'Backend';
              return (
                <div key={pillar.roman} className={`ed-spec-item${isOpen ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="ed-spec-trigger"
                    aria-expanded={isOpen}
                    onClick={() => {
                      soundscape.playBrassClick();
                      setOpenPillar((prev) => (prev === pillar.roman ? null : pillar.roman));
                    }}
                  >
                    <div className="ed-spec-head">
                      <h2>{label}</h2>
                      <span className={`ed-plus${isOpen ? ' is-open' : ''}`} aria-hidden="true">
                        +
                      </span>
                    </div>
                    <p className="ed-spec-line">
                      {pillar.tools.map((t) => t.name).join(' · ')}
                    </p>
                  </button>

                  <div inert={!isOpen} className={`ed-drawer${isOpen ? ' is-open' : ''}`}>
                    <div className="ed-drawer-inner">
                      <dl className="ed-spec-proofs">
                        {pillar.tools.map((t) => (
                          <div key={t.id}>
                            <dt>{t.name}</dt>
                            <dd>{t.proof}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. SELECTED WORK: The Numbered Plates */}
        <section className="ed-work" id="work">
          <div className="ed-chapter-cue">
            <span>Selected Work</span>
          </div>

          <div className="ed-plate-list">
            {PROJECT_ARTIFACTS.map((item, idx) => {
              const isOpen = Boolean(openProjects[item.id]);
              const lens = lenses[item.id] || 'failure';
              const copy =
                lens === 'failure'
                  ? item.brokeFirst
                  : lens === 'refusal'
                  ? item.refused
                  : item.unfinished;
              const panelId = `ed-panel-${item.id}`;
              const hook = WORK_HOOKS[item.id] || item.subtitle;

              return (
                <article key={item.id} className={`ed-plate${isOpen ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="ed-plate-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleProject(item.id)}
                  >
                    <span className="ed-plate-num" aria-hidden="true">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="ed-plate-title">
                      <h3>{item.title}</h3>
                      <p className="ed-plate-hook">{hook}</p>
                      <span className="ed-highlight">{item.highlight}</span>
                    </div>
                    <span className={`ed-plus${isOpen ? ' is-open' : ''}`} aria-hidden="true">
                      +
                    </span>
                  </button>

                  <div id={panelId} inert={!isOpen} className={`ed-drawer${isOpen ? ' is-open' : ''}`}>
                    <div className="ed-drawer-inner">
                      <div className="ed-plate-body">
                        <p className="ed-work-thesis">&ldquo;{item.thesis}&rdquo;</p>

                        <div
                          className="ed-lens-row"
                          role="group"
                          aria-label={`${item.title} notes`}
                        >
                          {(
                            [
                              ['failure', 'Broke first'],
                              ['refusal', 'Refused'],
                              ['next', 'Open next'],
                            ] as const
                          ).map(([k, label]) => (
                            <button
                              key={k}
                              type="button"
                              aria-pressed={lens === k}
                              className={`ed-lens-btn${lens === k ? ' active' : ''}`}
                              onClick={() => setLens(item.id, k)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <p className="ed-work-copy">{copy}</p>
                        <p className="ed-work-stack">{item.stack.join(' · ')}</p>

                        <div className="ed-work-links">
                          <div className="ed-work-ext">
                            {item.links[0] ? (
                              <a
                                href={item.links[0].href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ed-text-link ed-with-arrow"
                              >
                                <span>GitHub</span>
                                <EditorialArrow dir="ne" />
                              </a>
                            ) : null}
                            {item.links[1] ? (
                              <a
                                href={item.links[1].href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ed-text-link ed-with-arrow"
                              >
                                <span>Live</span>
                                <EditorialArrow dir="ne" />
                              </a>
                            ) : null}
                          </div>
                          <Link href={`/work/${item.id}`} className="ed-text-link is-accent ed-with-arrow">
                            <span>Read case study</span>
                            <EditorialArrow dir="right" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 5. CONTACT: The Closing Invitation */}
        <section className="ed-contact" id="contact">
          <div className="ed-chapter-cue">
            <span>Contact</span>
          </div>

          <h2 className="ed-closing-head">
            Open for Backend &amp; AI Systems <em>internships</em>.
          </h2>

          <div className="ed-email-block">
            <a href={`mailto:${PROFILE.email}`} className="ed-email-display">
              {PROFILE.email}
            </a>
            <button type="button" className="ed-text-link is-accent" onClick={handleCopyEmail}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <nav className="ed-closing-links" aria-label="Profile links">
            <a
              href={PROFILE.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ed-text-link ed-with-arrow"
            >
              <span>GitHub</span>
              <EditorialArrow dir="ne" />
            </a>
            <a
              href={PROFILE.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ed-text-link ed-with-arrow"
            >
              <span>LinkedIn</span>
              <EditorialArrow dir="ne" />
            </a>
            <a
              href={PROFILE.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ed-text-link ed-with-arrow"
            >
              <span>Resume</span>
              <EditorialArrow dir="ne" />
            </a>
            <button
              type="button"
              className="ed-text-link is-accent"
              onClick={() => setMirrorOpen(true)}
            >
              Ask the Mirror
            </button>
          </nav>

          <footer className="ed-footer">
            <span>{PROFILE.footerTagline}</span>
            <span className="ed-num">2026</span>
          </footer>
        </section>
      </main>

      {/* Refined Frosted Mirror Bottom Sheet */}
      {mirrorOpen ? (
        <div
          className="ed-sheet-backdrop"
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edMirrorTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMirrorOpen(false);
          }}
        >
          <div className="ed-sheet">
            <div className="ed-sheet-grip" aria-hidden="true" />
            <div className="ed-sheet-head">
              <div className="ed-sheet-title">
                <svg
                  viewBox="0 0 22 26"
                  width="18"
                  height="22"
                  fill="none"
                  className="ed-mirror-icon"
                  aria-hidden="true"
                >
                  <ellipse cx="11" cy="12" rx="7.6" ry="9.8" stroke="currentColor" strokeWidth="1.2" />
                  <ellipse cx="11" cy="12" rx="5.6" ry="7.8" stroke="currentColor" strokeOpacity="0.32" strokeWidth="0.8" />
                  <path d="M7.6 9.6L12.8 5.8M8.6 13.8L14.2 9.6" stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.9" strokeLinecap="round" />
                  <path d="M7.5 23.6h7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                </svg>
                <div className="ed-sheet-heading-text">
                  <strong id="edMirrorTitle">Ask the Mirror</strong>
                  <span>Interactive Q&amp;A</span>
                </div>
              </div>
              <button
                type="button"
                className="ed-sheet-close"
                aria-label="Close mirror"
                onClick={() => setMirrorOpen(false)}
              >
                <svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
                  <path d="M2.5 2.5l9 9M11.5 2.5l-9 9" />
                </svg>
              </button>
            </div>

            <div className="ed-sheet-body">
              {lastAsked ? <p className="ed-sheet-asked">&ldquo;{lastAsked}&rdquo;</p> : null}
              <p className={`ed-sheet-reply tone-${mirrorTone}`} aria-live="polite">
                {mirrorPending ? 'Consulting the archive...' : mirrorText}
              </p>

              <div className="ed-sheet-pills">
                {QUICK_ASK_PILLS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="ed-sheet-pill"
                    onClick={() => void askMirror(p.question)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              className="ed-sheet-form"
              onSubmit={(e) => {
                e.preventDefault();
                void askMirror(question);
              }}
            >
              <input
                type="text"
                value={question}
                maxLength={240}
                disabled={mirrorPending}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about projects, tradeoffs, stack..."
                aria-label="Ask the mirror a question"
              />
              <button
                type="submit"
                className="ed-sheet-send"
                aria-label="Send question"
                disabled={mirrorPending}
              >
                <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 12.8V3.4M4 7.2L8 3.2l4 4" />
                </svg>
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
