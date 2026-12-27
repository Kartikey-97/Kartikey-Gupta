'use client';

import { useEffect, useMemo, useState } from 'react';
import { CONTACT_LINKS, NAV_ITEMS, PROFILE, RECORD_ITEMS } from '@/content/profile';
import { DIARY_MARGIN_NOTES, DIARY_PARAGRAPHS, buildLiveDiaryDate } from '@/content/diary';
import { STACK_PILLARS } from '@/content/stack';
import { PROJECT_ARTIFACTS } from '@/content/projects';
import { MIRROR_API_ENDPOINT, QUICK_ASK_PILLS } from '@/content/mirror-knowledge';
import { soundscape } from '@/engine/shared/soundscape';
import { evaluateClientLayer0, evaluateLocalRAG } from '@/sections/contact/engine/layer0-router';
import { HeroSection } from '@/sections/hero/HeroSection';
import { FogCurtain } from './shell/FogCurtain';
import './mobile-edition.css';

interface Layer0Result {
  reply?: string;
  effect?: string;
  lore?: boolean;
  golden?: boolean;
}

export function MobileEdition() {
  const [activeId, setActiveId] = useState('sec-hero');
  const [soundOn, setSoundOn] = useState(false);
  const [liveDate, setLiveDate] = useState({ folioStamp: 'FOLIO ENTRY · LIVE', handwritten: '' });
  const [emperorPulse, setEmperorPulse] = useState(false);
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [tyrantLit, setTyrantLit] = useState(false);
  const [raisedFileIdx, setRaisedFileIdx] = useState<number>(-1);
  const [modalIdx, setModalIdx] = useState<number>(-1);
  const [exhibitMode, setExhibitMode] = useState<'image' | 'embed'>('image');
  const [embedActive, setEmbedActive] = useState(false);
  const [copied, setCopied] = useState(false);
  const [question, setQuestion] = useState('');
  const [mirrorPending, setMirrorPending] = useState(false);
  const [mirrorText, setMirrorText] = useState(
    "Ask what you wish to know about Kartikey's projects, stack, or background."
  );
  const [mirrorTone, setMirrorTone] = useState<'normal' | 'lore' | 'golden' | 'adam'>('normal');

  const allTools = useMemo(
    () => STACK_PILLARS.flatMap((p) => p.tools.map((t) => ({ ...t, pillar: `${p.roman} · ${p.title}` }))),
    []
  );
  const activeTool = allTools.find((t) => t.id === activeToolId) || null;
  const activeProject = modalIdx >= 0 ? PROJECT_ARTIFACTS[modalIdx] : null;

  useEffect(() => {
    const d = buildLiveDiaryDate(new Date());
    setLiveDate(d);
    setSoundOn(soundscape.isEnabled());
    return soundscape.subscribe(setSoundOn);
  }, []);

  useEffect(() => {
    const sectionIds = NAV_ITEMS.map((i) => i.id);
    const onScroll = () => {
      const probe = window.scrollY + window.innerHeight * 0.34;
      let cur = 'sec-hero';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.offsetTop;
        if (top <= probe) cur = id;
      }
      setActiveId((prev) => (prev === cur ? prev : cur));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (modalIdx < 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalIdx(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalIdx]);

  const openDossier = (idx: number) => {
    soundscape.playParchment();
    setRaisedFileIdx(idx);
    setExhibitMode('image');
    setEmbedActive(false);
    setModalIdx(idx);
  };

  const triggerEmperor = () => {
    soundscape.playBrassClick();
    setEmperorPulse(true);
    window.setTimeout(() => setEmperorPulse(false), 1800);
  };

  const triggerTyrantStrike = () => {
    soundscape.playThunder(true);
    setTyrantLit(true);
    window.setTimeout(() => setTyrantLit(false), 480);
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
    soundscape.playBrassClick();

    const layer0 = (evaluateClientLayer0 as (q: string, side: string) => Layer0Result | null)(
      cleaned,
      'left'
    );
    if (layer0 && layer0.reply) {
      setMirrorText(layer0.reply);
      setMirrorTone(layer0.golden ? 'golden' : layer0.effect?.startsWith('adam') ? 'adam' : layer0.lore ? 'lore' : 'normal');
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
        fallback?.reply || 'The silver mists are quiet — try asking about PhaseSight, ManakSetu, or CyberMesh.'
      );
    } catch {
      const fallback = (evaluateLocalRAG as (q: string) => Layer0Result | null)(cleaned);
      setMirrorText(
        fallback?.reply || 'The silver mists are quiet — try asking about PhaseSight, ManakSetu, or CyberMesh.'
      );
    } finally {
      setMirrorPending(false);
    }
  };

  return (
    <div className="mob-app">
      <FogCurtain />

      <nav className="portfolio-nav visible" aria-label="Portfolio sections">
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
        <a
          href={PROFILE.resumeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="nav-resume"
          onClick={() => soundscape.playBrassClick()}
        >
          CV ↗
        </a>
        <button
          type="button"
          className={`portfolio-nav-btn sound-btn${soundOn ? ' sound-on' : ''}`}
          onClick={() => soundscape.toggle()}
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Mute tactile soundscape' : 'Enable subtle tactile soundscape'}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            {soundOn ? (
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            ) : (
              <>
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </>
            )}
          </svg>
        </button>
      </nav>

      <main>
        {/* 0. HERO — Single crisp grabbable 3D Tarot Card (the only WebGL context on mobile!) */}
        <section className="mob-hero-wrap" id="sec-hero">
          <HeroSection />
        </section>

        {/* 1. ABOUT — Physical cotton-rag diary (zero WebGL, zero crash/reload, instant sync) */}
        <section className="mob-section mob-about" id="sec-about">
          <div className="mob-chapter-kicker">Chapter I · The Study</div>
          <p className="mob-bridge">Below the fog, a desk still warm.</p>
          <h2 className="mob-h2">About Me</h2>
          <p className="mob-lede">{PROFILE.headline}</p>

          <div className="mob-diary-stack">
            <div className="mob-diary-under" aria-hidden="true" />
            <article className={`mob-diary-sheet${emperorPulse ? ' is-emperor' : ''}`}>
              <div className="mob-diary-meta">{liveDate.folioStamp}</div>
              <div className="mob-diary-date">{liveDate.handwritten}</div>
              {DIARY_PARAGRAPHS.map((p) => (
                <p key={p} className="mob-diary-p">
                  {p}
                </p>
              ))}
              <div className="mob-diary-sig">— Kartikey</div>

              <div className="mob-margin-notes">
                {DIARY_MARGIN_NOTES.map((n) => (
                  <div key={n.tag} className="mob-margin-note">
                    {n.text}
                  </div>
                ))}
                <button
                  type="button"
                  className="mob-emperor-btn"
                  aria-label="Inked margin emblem"
                  onClick={triggerEmperor}
                >
                  <svg width="46" height="48" viewBox="0 0 200 210" fill="currentColor" aria-hidden="true">
                    <path d="M100 10 L108 26 L100 42 L92 26 Z" />
                    <path d="M90 30 L72 19 L76 34 L66 36 L78 46 L74 52 L88 47 L93 40 Z" />
                    <path d="M110 30 L128 19 L124 34 L134 36 L122 46 L126 52 L112 47 L107 40 Z" />
                    <path d="M100 69 C78 69, 62 85, 62 106 C62 123, 72 136, 86 141 C77 132, 74 118, 78 104 C82 90, 95 82, 108 84 C122 86, 130 98, 127 112 C125 122, 118 130, 108 134 C126 132, 138 119, 138 104 C138 84, 122 69, 100 69 Z" />
                    <path d="M69 138 L52 174 L74 162 L85 186 L92 150 C83 148, 75 144, 69 138 Z" />
                    <path d="M131 138 L148 174 L126 162 L104 198 L108 150 C117 148, 125 144, 131 138 Z" />
                  </svg>
                </button>
              </div>
            </article>
          </div>
        </section>

        {/* 2. STACK — Retina 2.5D carved stone monolith (zero missing WebGL slab!) */}
        <section className={`mob-section mob-stack${tyrantLit ? ' is-lightning' : ''}`} id="sec-tools">
          <div className="mob-chapter-kicker">Chapter II · The Quarry</div>
          <p className="mob-bridge">Beyond the study door, rain falls on older stone.</p>
          <h2 className="mob-h2">Tools &amp; Stack</h2>
          <p className="mob-lede">
            Core languages, ML frameworks, and backend infrastructure used across PhaseSight, ManakSetu, and CyberMesh.
          </p>

          <div className={`mob-stele-frame${tyrantLit ? ' is-trembling' : ''}`}>
            <img
              src="/assets/slate-stele-pale.webp"
              alt="Carved stone Tools and Stack monolith"
              className="mob-stele-img"
            />
            <div className="mob-stele-overlay">
              <div className="mob-stele-banner">TOOLS &amp; STACK</div>
              <div className="mob-stele-pillars">
                {STACK_PILLARS.map((pillar) => (
                  <div key={pillar.roman} className="mob-stele-col">
                    <div className="mob-stele-col-head">{pillar.title}</div>
                    {pillar.tools.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        className={`mob-stele-tool${activeToolId === tool.id ? ' active' : ''}`}
                        onClick={() => {
                          soundscape.playBrassClick();
                          setActiveToolId((prev) => (prev === tool.id ? null : tool.id));
                        }}
                      >
                        {tool.name}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="mob-tyrant-btn"
                aria-label="Call lightning on the storm emblem"
                onClick={triggerTyrantStrike}
              >
                ⚡
              </button>
            </div>
          </div>

          <div className="mob-proof-deck" aria-live="polite">
            <span className="mob-proof-code">{activeTool ? activeTool.code : 'STACK INDEX'}</span>
            <h3 className="mob-proof-title">
              {activeTool ? activeTool.name : 'Tap any tool to inspect usage'}
            </h3>
            <p className="mob-proof-line">
              {activeTool
                ? activeTool.proof
                : 'Every tool below maps directly to shipped work across machine perception, information retrieval, and backend infrastructure.'}
            </p>
          </div>

          <div className="mob-chip-row">
            {allTools.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`mob-chip${activeToolId === t.id ? ' active' : ''}`}
                onClick={() => {
                  soundscape.playBrassClick();
                  setActiveToolId((prev) => (prev === t.id ? null : t.id));
                }}
              >
                {t.name}
              </button>
            ))}
          </div>
        </section>

        {/* 3. PROJECTS — Crisp 2.5D leather folio + fanned dossiers (zero pure-black WebGL!) */}
        <section className="mob-section mob-projects" id="sec-projects">
          <div className="mob-chapter-kicker">Chapter III · The Archive</div>
          <p className="mob-bridge">Out of the storm, three dossiers stay sealed under amber glass.</p>
          <h2 className="mob-h2">Projects</h2>
          <p className="mob-lede">
            Flagship engineering work across optical metrology, grounded retrieval, and zero-trust infrastructure.
          </p>

          <div className="mob-folio-stage">
            <div className="mob-folio-sheets">
              {PROJECT_ARTIFACTS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  className={`mob-sheet-btn${raisedFileIdx === idx ? ' is-active' : ''}`}
                  onClick={() => openDossier(idx)}
                  aria-label={`Open ${item.title} dossier`}
                >
                  <span className="mob-sheet-tab">{item.tab}</span>
                  <span className="mob-sheet-title">{item.title}</span>
                  <img
                    src={item.media.coverImage || item.media.image}
                    alt={`${item.title} cover engraving`}
                    className="mob-sheet-art"
                  />
                </button>
              ))}
            </div>
            <div className="mob-folio-pocket">
              <div className="mob-folio-notch" aria-hidden="true" />
              <div className="mob-folio-plaque">
                <strong>SEALED ARTIFACTS</strong>
                <span>FOLIO 01 · BACKEND &amp; AI SYSTEMS</span>
              </div>
              <span className="mob-brass-corner bl" aria-hidden="true" />
              <span className="mob-brass-corner br" aria-hidden="true" />
            </div>
          </div>

          <div className="mob-proj-list">
            {PROJECT_ARTIFACTS.map((item, idx) => (
              <article key={item.id} className="mob-proj-card">
                <div className="mob-proj-head">
                  <span>{item.code}</span>
                  <span className="mob-proj-grade">{item.gradeFull}</span>
                </div>
                <h3>{item.title}</h3>
                <div className="mob-proj-sub">{item.subtitle}</div>
                <p className="mob-proj-summary">{item.cardSummary}</p>
                <p className="mob-proj-metric">{item.impactMetric}</p>
                <div className="mob-proj-actions">
                  <div className="mob-proj-links">
                    {item.links[0] ? (
                      <a
                        href={item.links[0].href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mob-proj-link"
                      >
                        GitHub ↗
                      </a>
                    ) : null}
                    {item.links[1] ? (
                      <a
                        href={item.links[1].href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mob-proj-link"
                      >
                        Live ↗
                      </a>
                    ) : null}
                  </div>
                  <button type="button" className="mob-proj-cta" onClick={() => openDossier(idx)}>
                    Dossier →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 4. CONTACT — Ornate 2.5D silver mirror + live Q&A */}
        <section className="mob-section mob-contact" id="sec-contact">
          <div className="mob-chapter-kicker">Chapter IV · The Parlor</div>
          <p className="mob-bridge">At the end of the hall, silver waits for a polite question.</p>
          <h2 className="mob-h2">Get in touch</h2>
          <div className="mob-avail">
            <span className="mob-avail-dot" aria-hidden="true" />
            <span>{PROFILE.availability}</span>
          </div>

          <div className="mob-mirror-wrap">
            <div className={`mob-mirror-glass${mirrorPending ? ' is-divining' : ''}`} aria-live="polite">
              <p className={`mob-mirror-reply tone-${mirrorTone}`}>
                {mirrorPending ? 'Consulting the silver mist…' : mirrorText}
              </p>
            </div>
            <img
              src="/assets/mirror-frame.webp"
              alt="Ornate antique silver mirror frame"
              className="mob-mirror-frame"
            />
          </div>

          <form
            className="mob-mirror-form"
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
              placeholder="Ask the mirror about Kartikey..."
              aria-label="Ask the mirror a question"
            />
            <button type="submit" disabled={mirrorPending}>
              {mirrorPending ? '…' : 'Ask'}
            </button>
          </form>

          <div className="mob-chip-row">
            {QUICK_ASK_PILLS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="mob-chip"
                onClick={() => void askMirror(p.question)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="mob-record-grid" aria-label="Experience and credentials">
            {RECORD_ITEMS.map((rec) => (
              <div key={rec.id} className="mob-record-cell">
                <span className="mob-record-tag">{rec.tag}</span>
                <strong>{rec.title}</strong>
                <span>{rec.meta}</span>
              </div>
            ))}
          </div>

          <div className="mob-contact-list">
            {CONTACT_LINKS.map((link) =>
              link.copyable ? (
                <div key={link.id} className="mob-c-row">
                  <div className="mob-c-left">
                    <span className="mob-c-label">{link.label}</span>
                    <span className="mob-c-val">{link.value}</span>
                  </div>
                  <button type="button" className="mob-c-act" onClick={handleCopyEmail}>
                    {copied ? 'Copied ✓' : link.actionLabel}
                  </button>
                </div>
              ) : (
                <a
                  key={link.id}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mob-c-row"
                  onClick={() => soundscape.playBrassClick()}
                >
                  <div className="mob-c-left">
                    <span className="mob-c-label">{link.label}</span>
                    <span className="mob-c-val">{link.value}</span>
                  </div>
                  <span className="mob-c-act">{link.actionLabel}</span>
                </a>
              )
            )}
          </div>

          <div className="mob-footer-bar">
            <span>{PROFILE.footerTagline}</span>
            <span>Backend Architecture · AI Systems · {PROFILE.availability}</span>
          </div>
        </section>
      </main>

      {/* Aged-Paper Dossier Modal */}
      {activeProject ? (
        <div
          className="mob-dossier-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobDossierTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalIdx(-1);
          }}
        >
          <article className="mob-dossier-sheet">
            <div className="mob-dossier-top">
              <span>
                {activeProject.tab} · {activeProject.code}
              </span>
              <div className="mob-dossier-nav">
                <button
                  type="button"
                  className="mob-paper-btn"
                  aria-label="Previous project"
                  onClick={() =>
                    openDossier((modalIdx - 1 + PROJECT_ARTIFACTS.length) % PROJECT_ARTIFACTS.length)
                  }
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="mob-paper-btn"
                  aria-label="Next project"
                  onClick={() => openDossier((modalIdx + 1) % PROJECT_ARTIFACTS.length)}
                >
                  ›
                </button>
                <button
                  type="button"
                  className="mob-paper-btn"
                  aria-label="Close dossier"
                  onClick={() => setModalIdx(-1)}
                >
                  ×
                </button>
              </div>
            </div>

            <h2 id="mobDossierTitle">{activeProject.title}</h2>
            <div className="mob-dossier-sub">{activeProject.subtitle}</div>
            <div className="mob-dossier-metric">{activeProject.impactMetric}</div>

            {activeProject.media.embedUrl ? (
              <div className="mob-exhibit-tabs">
                <button
                  type="button"
                  className={`mob-exhibit-tab${exhibitMode === 'image' ? ' active' : ''}`}
                  onClick={() => {
                    setExhibitMode('image');
                    setEmbedActive(false);
                  }}
                >
                  Capture
                </button>
                <button
                  type="button"
                  className={`mob-exhibit-tab${exhibitMode === 'embed' ? ' active' : ''}`}
                  onClick={() => setExhibitMode('embed')}
                >
                  Interactive Site
                </button>
              </div>
            ) : null}

            <div className="mob-exhibit-box">
              {exhibitMode === 'embed' && activeProject.media.embedUrl ? (
                embedActive ? (
                  <iframe
                    src={activeProject.media.embedUrl}
                    title={`${activeProject.title} live preview`}
                    loading="lazy"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  />
                ) : (
                  <div className="mob-embed-gate">
                    <span>{activeProject.media.embedUrl}</span>
                    <button type="button" onClick={() => setEmbedActive(true)}>
                      Launch Live Preview ▶
                    </button>
                  </div>
                )
              ) : (
                <img src={activeProject.media.image} alt={`${activeProject.title} capture`} />
              )}
            </div>
            <div className="mob-dossier-cap">{activeProject.media.caption}</div>

            <div className="mob-dossier-block">
              <h3>Premise &amp; Objective</h3>
              <p>{activeProject.problem}</p>
            </div>
            <div className="mob-dossier-block">
              <h3>Architecture &amp; Mechanics</h3>
              <p>{activeProject.architecture}</p>
            </div>
            <div className="mob-dossier-block">
              <h3>Observed Behavior</h3>
              <p>{activeProject.outcome}</p>
            </div>
            <div className="mob-dossier-block">
              <h3>Instrumentation</h3>
              <div className="mob-stack-tags">
                {activeProject.stack.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
            </div>

            <div className="mob-dossier-links">
              {activeProject.links.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                  {l.label}
                </a>
              ))}
            </div>
          </article>
        </div>
      ) : null}
    </div>
  );
}
