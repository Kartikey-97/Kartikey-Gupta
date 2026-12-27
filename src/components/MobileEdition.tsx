'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CONTACT_LINKS, PROFILE, RECORD_ITEMS } from '@/content/profile';
import { buildLiveDiaryDate } from '@/content/diary';
import { STACK_PILLARS } from '@/content/stack';
import { PROJECT_ARTIFACTS } from '@/content/projects';
import { MIRROR_API_ENDPOINT, QUICK_ASK_PILLS } from '@/content/mirror-knowledge';
import { soundscape } from '@/engine/shared/soundscape';
import { evaluateClientLayer0, evaluateLocalRAG } from '@/sections/contact/engine/layer0-router';
import { MobileAtmosphere } from './MobileAtmosphere';
import { MobileFogCurtain } from './MobileFogCurtain';
import { MobileHeroCard } from './MobileHeroCard';
import './mobile-edition.css';

type LensKey = 'failure' | 'refusal' | 'next';
type NavKey = 'about' | 'stack' | 'work' | 'contact';

interface Layer0Result {
  reply?: string;
  effect?: string;
  lore?: boolean;
  golden?: boolean;
}

/* Direct, grounded mobile bio (keeps desktop 3D World diary prose untouched) */
const MOBILE_ABOUT_PARAGRAPHS: string[] = [
  "I'm Kartikey Gupta, a B.Tech CSE student at ABES Engineering College focused on backend engineering and applied AI systems. I care most about the places software fails quietly: bad inputs, retrieval misses, tail latency, and weak trust boundaries.",
  "Most of my recent work sits between Python/FastAPI services and ML pipelines: contactless vibration measurement from video (PhaseSight), clause-grounded standards search over tenders (ManakSetu), and a zero-trust service-mesh proxy (CyberMesh). When a system isn't confident, I'd rather surface that than return a convincing guess.",
  "Previously, I interned at Technoledge India working on Django and an NLP parser. Right now I'm looking for Backend or AI Systems internships where I can build and ship production infrastructure.",
];

export function MobileEdition() {
  const [activeNav, setActiveNav] = useState<NavKey>('about');
  const [scrollPct, setScrollPct] = useState(0);
  const [openProjects, setOpenProjects] = useState<Record<string, boolean>>({});
  const [lenses, setLenses] = useState<Record<string, LensKey>>(() =>
    Object.fromEntries(PROJECT_ARTIFACTS.map((p) => [p.id, 'failure']))
  );
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [emperorLit, setEmperorLit] = useState(false);
  const [folioStamp, setFolioStamp] = useState('FOLIO ENTRY · LIVE');
  const [copied, setCopied] = useState(false);

  const [mirrorOpen, setMirrorOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [mirrorPending, setMirrorPending] = useState(false);
  const [mirrorText, setMirrorText] = useState(
    "Ask anything about Kartikey's projects, engineering tradeoffs, stack, or internship availability."
  );
  const [mirrorTone, setMirrorTone] = useState<'normal' | 'lore' | 'golden' | 'adam'>('normal');

  const allTools = useMemo(
    () => STACK_PILLARS.flatMap((p) => p.tools.map((t) => ({ ...t, pillar: p.title }))),
    []
  );
  const activeTool = allTools.find((t) => t.id === activeToolId) || null;

  useEffect(() => {
    setFolioStamp(buildLiveDiaryDate(new Date()).folioStamp);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const sy = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollPct(Math.min(100, Math.max(0, (sy / maxScroll) * 100)));

      const probe = sy + window.innerHeight * 0.35;
      const contactEl = document.getElementById('contact');
      const workEl = document.getElementById('work');
      const stackEl = document.getElementById('stack');
      if (contactEl && contactEl.offsetTop <= probe) setActiveNav('contact');
      else if (workEl && workEl.offsetTop <= probe) setActiveNav('work');
      else if (stackEl && stackEl.offsetTop <= probe) setActiveNav('stack');
      else setActiveNav('about');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mirrorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMirrorOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mirrorOpen]);

  const toggleProject = (id: string) => {
    soundscape.playBrassClick();
    setOpenProjects((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setLens = (id: string, key: LensKey) => {
    soundscape.playBrassClick();
    setLenses((prev) => ({ ...prev, [id]: key }));
  };

  const handleCopyEmail = async () => {
    soundscape.playBrassClick();
    try {
      await navigator.clipboard.writeText(PROFILE.email);
    } catch {
      /* ignore */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const askMirror = async (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned || mirrorPending) return;
    setQuestion('');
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

  return (
    <div className="ml-app">
      {/* Vertical billowing gray fog opening (holds ~1s then parts up/down into Hero) */}
      <MobileFogCurtain ready />

      {/* Interactive Gray Fog + Seven Pure Lights wisps + subtle foreground card veil */}
      <MobileAtmosphere />

      <header className="ml-topbar">
        <a href="#top" className="ml-brand" aria-label="Back to top">
          <span className="ml-monogram" aria-hidden="true">
            KG
          </span>
        </a>

        <nav className="ml-nav-links" aria-label="Primary sections">
          <a href="#about" className={activeNav === 'about' ? 'active' : undefined}>
            About
          </a>
          <a href="#stack" className={activeNav === 'stack' ? 'active' : undefined}>
            Stack
          </a>
          <a href="#work" className={activeNav === 'work' ? 'active' : undefined}>
            Work
          </a>
          <a href="#contact" className={activeNav === 'contact' ? 'active' : undefined}>
            Contact
          </a>
        </nav>

        <div className="ml-nav-actions">
          <button type="button" className="ml-ask-pill" onClick={() => setMirrorOpen(true)}>
            Ask
          </button>
          <a
            href={PROFILE.resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-cv-pill"
          >
            CV ↗
          </a>
        </div>

        <div className="ml-scroll-rail" style={{ width: `${scrollPct.toFixed(1)}%` }} aria-hidden="true" />
      </header>

      <main className="ml-main" id="top">
        {/* 1. HERO */}
        <section className="ml-hero">
          <div className="ml-hero-meta">
            <span className="ml-hero-status">
              <span className="ml-dot" aria-hidden="true" />
              <span>{PROFILE.availability}</span>
            </span>
          </div>

          <div className="ml-hero-center">
            <MobileHeroCard />
            <p className="ml-hero-thesis">
              I build systems that know when not to trust their own output.
            </p>
          </div>
        </section>

        {/* 2. ABOUT ME */}
        <section className="ml-section" id="about">
          <div className="ml-kicker">I · About Me</div>
          <h2 className="ml-h2">About Me</h2>
          <div className="ml-essay">
            {MOBILE_ABOUT_PARAGRAPHS.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>

          <div className="ml-record-list">
            {RECORD_ITEMS.map((rec) => (
              <div key={rec.id} className="ml-record-row">
                <span className="ml-record-tag">{rec.tag}</span>
                <strong>{rec.title}</strong>
                <span>{rec.meta}</span>
              </div>
            ))}
          </div>

          <div className="ml-sign">Kartikey</div>
          <button
            type="button"
            className={`ml-emperor-mark${emperorLit ? ' is-lit' : ''}`}
            onClick={() => {
              soundscape.playBrassClick();
              setEmperorLit((prev) => !prev);
            }}
          >
            <span>{folioStamp}</span>
            <span aria-hidden="true">✦</span>
          </button>
        </section>

        {/* 3. TECH STACK */}
        <section className="ml-section" id="stack">
          <div className="ml-kicker">II · Tech Stack</div>
          <h2 className="ml-h2">Tech Stack</h2>
          <p className="ml-sub">
            Tap any tool to see where and how I&apos;ve actually used it.
          </p>

          <div className="ml-tool-groups">
            {STACK_PILLARS.map((pillar) => (
              <div key={pillar.roman}>
                <div className="ml-tool-group-label">
                  {pillar.roman} · {pillar.title}
                </div>
                <div className="ml-tool-chips">
                  {pillar.tools.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`ml-chip${activeToolId === t.id ? ' active' : ''}`}
                      onClick={() => {
                        soundscape.playBrassClick();
                        setActiveToolId((prev) => (prev === t.id ? null : t.id));
                      }}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {activeTool ? (
            <div className="ml-proof-note" aria-live="polite">
              <strong>
                {activeTool.code} · {activeTool.name}
              </strong>
              <p>{activeTool.proof}</p>
            </div>
          ) : null}
        </section>

        {/* 4. SELECTED WORK */}
        <section className="ml-section" id="work">
          <div className="ml-kicker">III · Selected Work</div>
          <h2 className="ml-h2">Selected Work</h2>
          <p className="ml-sub">
            Tap a project to open engineering tradeoffs, metrics, stack, and links.
          </p>

          <div className="ml-work-list">
            {PROJECT_ARTIFACTS.map((item, idx) => {
              const isOpen = Boolean(openProjects[item.id]);
              const lens = lenses[item.id] || 'failure';
              const copy =
                lens === 'failure'
                  ? item.brokeFirst
                  : lens === 'refusal'
                  ? item.refused
                  : item.unfinished;
              const panelId = `ml-panel-${item.id}`;
              return (
                <article key={item.id} className={`ml-case${isOpen ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="ml-case-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleProject(item.id)}
                  >
                    <div className="ml-case-meta">
                      <span>
                        {String(idx + 1).padStart(2, '0')} · {item.code}
                      </span>
                      <span className="ml-case-status">
                        {item.year} · {item.gradeShort}
                      </span>
                    </div>

                    <div className="ml-case-head-row">
                      <div className="ml-case-head">
                        <h3>{item.title}</h3>
                        <span className="ml-case-sub">{item.subtitle}</span>
                      </div>
                      <span className="ml-case-toggle" aria-hidden="true">
                        <span>{isOpen ? 'Close' : 'Open'}</span>
                        <span className="ml-case-plus">{isOpen ? '−' : '+'}</span>
                      </span>
                    </div>
                  </button>

                  <div id={panelId} className={`ml-case-drawer${isOpen ? ' is-open' : ''}`}>
                    <div className="ml-case-drawer-inner">
                      <div className="ml-case-body">
                        <p className="ml-case-thesis">&ldquo;{item.thesis}&rdquo;</p>

                        <div className="ml-lens-tabs" role="tablist" aria-label={`${item.title} notes`}>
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
                              role="tab"
                              aria-selected={lens === k}
                              className={`ml-lens-tab${lens === k ? ' active' : ''}`}
                              onClick={() => setLens(item.id, k)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <p className="ml-lens-copy">{copy}</p>
                        <p className="ml-metric">{item.impactMetric}</p>

                        <div className="ml-inline-stack">
                          {item.stack.map((s) => (
                            <span key={s}>{s}</span>
                          ))}
                        </div>

                        <div className="ml-case-footer">
                          <div className="ml-case-ext">
                            {item.links[0] ? (
                              <a
                                href={item.links[0].href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ml-link-sm"
                              >
                                GitHub ↗
                              </a>
                            ) : null}
                            {item.links[1] ? (
                              <a
                                href={item.links[1].href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ml-link-sm"
                              >
                                Live ↗
                              </a>
                            ) : null}
                          </div>
                          <Link href={`/work/${item.id}`} className="ml-monograph-link">
                            Monograph →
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

        {/* 5. GET IN TOUCH */}
        <section className="ml-section ml-contact-section" id="contact">
          <div className="ml-kicker">IV · Get in Touch</div>
          <h2 className="ml-h2">Get in Touch</h2>
          <p className="ml-sub">
            Open for Backend and AI Systems internships. Reach out directly or ask the mirror about any project above.
          </p>

          <div className="ml-contact-list">
            {CONTACT_LINKS.map((link) =>
              link.copyable ? (
                <div key={link.id} className="ml-c-row">
                  <div className="ml-c-left">
                    <span className="ml-c-label">{link.label}</span>
                    <span className="ml-c-val">{link.value}</span>
                  </div>
                  <button type="button" className="ml-c-act" onClick={handleCopyEmail}>
                    {copied ? 'Copied ✓' : link.actionLabel}
                  </button>
                </div>
              ) : (
                <a
                  key={link.id}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-c-row"
                  onClick={() => soundscape.playBrassClick()}
                >
                  <div className="ml-c-left">
                    <span className="ml-c-label">{link.label}</span>
                    <span className="ml-c-val">{link.value}</span>
                  </div>
                  <span className="ml-c-act">{link.actionLabel}</span>
                </a>
              )
            )}
          </div>

          <button type="button" className="ml-mirror-trigger" onClick={() => setMirrorOpen(true)}>
            Ask the Mirror about my work →
          </button>

          <footer className="ml-footer">
            <span>{PROFILE.footerTagline}</span>
            <span>{PROFILE.availability}</span>
          </footer>
        </section>
      </main>

      {/* Full-Height Slide-Up Mirror Sheet */}
      {mirrorOpen ? (
        <div
          className="ml-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mlMirrorTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMirrorOpen(false);
          }}
        >
          <div className="ml-sheet">
            <div className="ml-sheet-head">
              <div>
                <span>Interactive Q&amp;A</span>
                <strong id="mlMirrorTitle">Ask the Mirror</strong>
              </div>
              <button
                type="button"
                className="ml-sheet-close"
                aria-label="Close mirror"
                onClick={() => setMirrorOpen(false)}
              >
                ×
              </button>
            </div>

            <div className="ml-sheet-body">
              <p className={`ml-sheet-reply tone-${mirrorTone}`} aria-live="polite">
                {mirrorPending ? 'Consulting the silver mist…' : mirrorText}
              </p>

              <div className="ml-sheet-pills">
                {QUICK_ASK_PILLS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="ml-chip"
                    onClick={() => void askMirror(p.question)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              className="ml-sheet-form"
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
              <button type="submit" disabled={mirrorPending}>
                {mirrorPending ? '…' : 'Ask'}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
