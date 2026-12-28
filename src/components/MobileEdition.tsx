'use client';

import { useEffect, useState } from 'react';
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
import './mobile-edition.css';

type LensKey = 'failure' | 'refusal' | 'next';

interface Layer0Result {
  reply?: string;
  effect?: string;
  lore?: boolean;
  golden?: boolean;
}

const ABOUT_PARAGRAPHS: string[] = [
  "I'm Kartikey Gupta, a B.Tech CSE student at ABES Engineering College focused on backend engineering and applied AI systems. I care most about the places software fails quietly: bad inputs, retrieval misses, tail latency, and weak trust boundaries.",
  "Most of my recent work sits between Python/FastAPI services and ML pipelines: contactless vibration measurement from video (PhaseSight), clause-grounded standards search over tenders (ManakSetu), and a zero-trust service-mesh proxy (CyberMesh). When a system isn't confident, I'd rather surface that than return a convincing guess.",
  "Previously, I interned at Technoledge India working on Django and an NLP parser. Right now I'm looking for Backend or AI Systems internships where I can build and ship production infrastructure.",
];

export function MobileEdition() {
  const [scrolled, setScrolled] = useState(false);
  const [openProjects, setOpenProjects] = useState<Record<string, boolean>>({});
  const [openPillar, setOpenPillar] = useState<string | null>(null);
  const [lenses, setLenses] = useState<Record<string, LensKey>>(() =>
    Object.fromEntries(PROJECT_ARTIFACTS.map((p) => [p.id, 'failure']))
  );
  const [folioStamp, setFolioStamp] = useState('');
  const [copied, setCopied] = useState(false);

  const [mirrorOpen, setMirrorOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [mirrorPending, setMirrorPending] = useState(false);
  const [mirrorText, setMirrorText] = useState(
    "Ask anything about Kartikey's projects, engineering tradeoffs, stack, or internship availability."
  );
  const [mirrorTone, setMirrorTone] = useState<'normal' | 'lore' | 'golden' | 'adam'>('normal');

  useEffect(() => {
    setFolioStamp(buildLiveDiaryDate(new Date()).folioStamp.replace('FOLIO ENTRY · ', ''));
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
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
    <div className="ed-app">
      {/* Fast 1s vertical gray fog opening */}
      <MobileFogCurtain ready />

      {/* Quiet obsidian Seven Pure Lights halo centerpiece & drifting ambient wisps */}
      <MobileAtmosphere />

      {/* Borderless minimal top bar: hairline appears gently on scroll */}
      <header className={`ed-topbar${scrolled ? ' is-scrolled' : ''}`}>
        <a href="#top" className="ed-mark" aria-label="Back to top">
          KG
        </a>
        <nav className="ed-top-actions" aria-label="Quick actions">
          <button type="button" className="ed-top-link" onClick={() => setMirrorOpen(true)}>
            Ask
          </button>
          <a
            href={PROFILE.resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ed-top-link"
          >
            CV ↗
          </a>
        </nav>
      </header>

      <main className="ed-main" id="top">
        {/* 1. HERO: Open Seven Pure Lights halo above a calm left-aligned editorial intro */}
        <section className="ed-hero">
          <div className="ed-hero-sky" aria-hidden="true" />
          <div className="ed-hero-copy">
            <p className="ed-hero-eyebrow">Backend &amp; AI Systems · Open for internships</p>
            <h1 className="ed-hero-name">
              {PROFILE.firstName} <em>{PROFILE.lastName}</em>
            </h1>
            <p className="ed-hero-lead">
              I build deterministic backends, grounded RAG pipelines, and optical systems that surface uncertainty instead of hiding it.
            </p>
            <div className="ed-hero-links">
              <a href="#work" className="ed-text-link is-accent">
                Selected Work ↓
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
                className="ed-text-link"
              >
                Resume ↗
              </a>
            </div>
          </div>
        </section>

        {/* 2. ABOUT */}
        <section className="ed-section" id="about">
          <div className="ed-sec-head">
            <h2>About</h2>
            <span className="ed-num">01</span>
          </div>

          <div className="ed-prose">
            {ABOUT_PARAGRAPHS.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>

          <div className="ed-ledger">
            {RECORD_ITEMS.map((rec) => (
              <div key={rec.id} className="ed-ledger-row">
                <div className="ed-ledger-main">
                  <strong>{rec.title}</strong>
                  <span>{rec.meta}</span>
                </div>
                <span className="ed-ledger-tag">
                  {rec.tag.charAt(0) + rec.tag.slice(1).toLowerCase()}
                </span>
              </div>
            ))}
          </div>

          <div className="ed-sign">
            <span>Kartikey</span>
            {folioStamp ? <span className="ed-num">{folioStamp}</span> : null}
          </div>
        </section>

        {/* 3. STACK: Clean hairline rows (tap any row to reveal proof notes) */}
        <section className="ed-section" id="stack">
          <div className="ed-sec-head">
            <h2>Stack</h2>
            <span className="ed-num">02</span>
          </div>

          <div className="ed-stack-list">
            {STACK_PILLARS.map((pillar) => {
              const isOpen = openPillar === pillar.roman;
              const label =
                pillar.roman === 'I'
                  ? 'Languages'
                  : pillar.roman === 'II'
                  ? 'AI & ML'
                  : 'Backend';
              return (
                <div key={pillar.roman} className="ed-stack-row">
                  <button
                    type="button"
                    className="ed-stack-trigger"
                    aria-expanded={isOpen}
                    onClick={() => {
                      soundscape.playBrassClick();
                      setOpenPillar((prev) => (prev === pillar.roman ? null : pillar.roman));
                    }}
                  >
                    <span className="ed-stack-label">{label}</span>
                    <span className="ed-stack-names">
                      {pillar.tools.map((t) => t.name).join(', ')}
                    </span>
                    <span className={`ed-plus${isOpen ? ' is-open' : ''}`} aria-hidden="true">
                      +
                    </span>
                  </button>

                  <div className={`ed-drawer${isOpen ? ' is-open' : ''}`}>
                    <div className="ed-drawer-inner">
                      <dl className="ed-stack-proofs">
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

        {/* 4. SELECTED WORK: Box-free hairline index, collapsed by default */}
        <section className="ed-section" id="work">
          <div className="ed-sec-head">
            <h2>Selected Work</h2>
            <span className="ed-num">03</span>
          </div>

          <div className="ed-work-list">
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
              const cleanSub =
                item.subtitle.charAt(0) + item.subtitle.slice(1).toLowerCase();

              return (
                <article key={item.id} className="ed-work-item">
                  <button
                    type="button"
                    className="ed-work-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleProject(item.id)}
                  >
                    <span className="ed-num ed-work-idx">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="ed-work-titleblock">
                      <h3>{item.title}</h3>
                      <span>{cleanSub}</span>
                    </div>
                    <div className="ed-work-right">
                      <span className="ed-num">{item.year}</span>
                      <span className={`ed-plus${isOpen ? ' is-open' : ''}`} aria-hidden="true">
                        +
                      </span>
                    </div>
                  </button>

                  <div id={panelId} className={`ed-drawer${isOpen ? ' is-open' : ''}`}>
                    <div className="ed-drawer-inner">
                      <div className="ed-work-body">
                        <p className="ed-work-thesis">&ldquo;{item.thesis}&rdquo;</p>

                        <div
                          className="ed-lens-row"
                          role="tablist"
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
                              role="tab"
                              aria-selected={lens === k}
                              className={`ed-lens-btn${lens === k ? ' active' : ''}`}
                              onClick={() => setLens(item.id, k)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <p className="ed-work-copy">{copy}</p>
                        <p className="ed-work-metric">{item.impactMetric}</p>
                        <p className="ed-work-stack">{item.stack.join(' · ')}</p>

                        <div className="ed-work-links">
                          <div className="ed-work-ext">
                            {item.links[0] ? (
                              <a
                                href={item.links[0].href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ed-text-link"
                              >
                                GitHub ↗
                              </a>
                            ) : null}
                            {item.links[1] ? (
                              <a
                                href={item.links[1].href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ed-text-link"
                              >
                                Live ↗
                              </a>
                            ) : null}
                          </div>
                          <Link href={`/work/${item.id}`} className="ed-text-link is-accent">
                            Read monograph →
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

        {/* 5. CONTACT */}
        <section className="ed-section ed-contact" id="contact">
          <div className="ed-sec-head">
            <h2>Contact</h2>
            <span className="ed-num">04</span>
          </div>
          <p className="ed-contact-lead">
            Open for Backend and AI Systems internships. Reach out directly or ask the mirror about any build above.
          </p>

          <div className="ed-ledger">
            {CONTACT_LINKS.map((link) =>
              link.copyable ? (
                <div key={link.id} className="ed-contact-row">
                  <div className="ed-contact-info">
                    <span className="ed-contact-label">{link.label}</span>
                    <span className="ed-contact-val">{link.value}</span>
                  </div>
                  <button type="button" className="ed-text-link is-accent" onClick={handleCopyEmail}>
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              ) : (
                <a
                  key={link.id}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ed-contact-row"
                  onClick={() => soundscape.playBrassClick()}
                >
                  <div className="ed-contact-info">
                    <span className="ed-contact-label">{link.label}</span>
                    <span className="ed-contact-val">{link.value}</span>
                  </div>
                  <span className="ed-text-link">{link.actionLabel}</span>
                </a>
              )
            )}
          </div>

          <div className="ed-mirror-cta">
            <button
              type="button"
              className="ed-text-link is-accent"
              onClick={() => setMirrorOpen(true)}
            >
              Ask the Mirror about my work →
            </button>
          </div>

          <footer className="ed-footer">
            <span>{PROFILE.footerTagline}</span>
            <span className="ed-num">2026</span>
          </footer>
        </section>
      </main>

      {/* Calm Hairline Mirror Sheet */}
      {mirrorOpen ? (
        <div
          className="ed-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edMirrorTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMirrorOpen(false);
          }}
        >
          <div className="ed-sheet">
            <div className="ed-sheet-head">
              <strong id="edMirrorTitle">Ask the Mirror</strong>
              <button
                type="button"
                className="ed-sheet-close"
                aria-label="Close mirror"
                onClick={() => setMirrorOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="ed-sheet-body">
              <p className={`ed-sheet-reply tone-${mirrorTone}`} aria-live="polite">
                {mirrorPending ? 'Thinking...' : mirrorText}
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
              <button type="submit" disabled={mirrorPending}>
                {mirrorPending ? '...' : 'Send'}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
