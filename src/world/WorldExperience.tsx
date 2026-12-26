'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CONTACT_LINKS, PROFILE, RECORD_ITEMS } from '@/content/profile';
import { QUICK_ASK_PILLS } from '@/content/mirror-knowledge';
import { PROJECT_ARTIFACTS } from '@/content/projects';
import { STACK_PILLARS } from '@/content/stack';
import { soundscape } from '@/engine/shared/soundscape';
import { LanternCursor } from '@/components/shell/LanternCursor';
import { FogCurtain } from '@/components/shell/FogCurtain';
import { STATIONS, type StationId } from './world-spline';
import { mountUnifiedWorld } from './mount-world';
import './world.css';

interface WorldController {
  jumpToStation: (id: StationId) => void;
  setReadAllDiary: (flag: boolean) => void;
  selectTool: (id: string) => void;
  hoverProject: (idx: number) => void;
  askMirror: (q: string) => Promise<void>;
  dispose: () => void;
}

export function WorldExperience() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fogRef = useRef<HTMLCanvasElement | null>(null);
  const boltRef = useRef<HTMLCanvasElement | null>(null);
  const mirrorFxRef = useRef<HTMLCanvasElement | null>(null);
  const mirrorOverlayRef = useRef<HTMLDivElement | null>(null);
  const mirrorMaskedWrapRef = useRef<HTMLDivElement | null>(null);
  const mirrorFormRef = useRef<HTMLFormElement | null>(null);
  const mirrorInputRef = useRef<HTMLInputElement | null>(null);
  const mirrorSubmitRef = useRef<HTMLButtonElement | null>(null);
  const ctrlRef = useRef<WorldController | null>(null);

  const [ready, setReady] = useState(false);
  const [activeStation, setActiveStation] = useState<StationId>('card');
  const [weights, setWeights] = useState<Record<StationId, number>>({
    card: 1,
    desk: 0,
    quarry: 0,
    archive: 0,
    parlor: 0,
  });
  const [worldU, setWorldU] = useState(0);
  const [diaryProgress, setDiaryProgress] = useState(0);
  const [readAllDiary, setReadAllDiary] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setReadAllDiary(true);
    }
  }, []);
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [modalIdx, setModalIdx] = useState<number>(-1);
  const [copied, setCopied] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [mirrorText, setMirrorText] = useState(
    "Ask what you wish to know about Kartikey's projects, stack, or background."
  );
  const [mirrorTone, setMirrorTone] = useState<'normal' | 'lore' | 'adam' | 'golden' | 'divining'>('normal');
  const [mirrorPending, setMirrorPending] = useState(false);
  const [mobileBannerDismissed, setMobileBannerDismissed] = useState(false);
  const [mirrorShift, setMirrorShift] = useState<'none' | 'adam' | 'amon'>('none');
  const [adamHush, setAdamHush] = useState(false);
  const [parlorHeading, setParlorHeading] = useState('Get in touch');
  const [pillWarn, setPillWarn] = useState(false);
  const [adamHijackCount, setAdamHijackCount] = useState(0);
  const [inputHijackGlow, setInputHijackGlow] = useState(false);
  const [inputLocked, setInputLocked] = useState(false);
  const [question, setQuestion] = useState('');
  const mirrorTextPlaneRef = useRef<HTMLDivElement | null>(null);
  const hijackTimersRef = useRef<number[]>([]);

  const allTools = useMemo(
    () =>
      STACK_PILLARS.flatMap((p) =>
        p.tools.map((t) => ({ ...t, pillarTitle: `${p.roman} · ${p.title}` }))
      ),
    []
  );
  const activeTool = allTools.find((t) => t.id === activeToolId) || null;
  const activeProject = modalIdx >= 0 ? PROJECT_ARTIFACTS[modalIdx] : null;

  useEffect(() => {
    setSoundOn(soundscape.isEnabled());
    return soundscape.subscribe(setSoundOn);
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    const ctrl = mountUnifiedWorld({
      canvas: canvasRef.current,
      fogCanvas: fogRef.current,
      boltCanvas: boltRef.current,
      mirrorFxCanvas: mirrorFxRef.current,
      mirrorOverlay: mirrorOverlayRef.current,
      mirrorTextPlane: mirrorTextPlaneRef.current,
      mirrorMaskedWrap: mirrorMaskedWrapRef.current,
      mirrorForm: mirrorFormRef.current,
      mirrorInput: mirrorInputRef.current,
      mirrorSubmit: mirrorSubmitRef.current,
      callbacks: {
        onReady: () => setReady(true),
        onState: (s: {
          activeStation: StationId;
          weights: Record<StationId, number>;
          u: number;
          diaryProgress: number;
        }) => {
          setActiveStation(s.activeStation);
          setWeights(s.weights);
          setWorldU(s.u);
          setDiaryProgress(s.diaryProgress);
        },
        onToolHover: (id: string | null) => setActiveToolId(id),
        onOpenProject: (idx: number) => setModalIdx(idx),
        onMirrorReply: (
          reply: string,
          tone: 'normal' | 'lore' | 'adam' | 'golden' | 'divining',
          shift: 'none' | 'adam' | 'amon' = 'none'
        ) => {
          setMirrorText(reply);
          setMirrorTone(tone);
          setMirrorShift(shift);
        },
        onMirrorPending: (pending: boolean) => setMirrorPending(pending),
        onMirrorEffect: (fx: 'adam_2' | 'adam_3' | 'clear_shift') => {
          if (fx === 'clear_shift') {
            setMirrorShift('none');
            return;
          }
          if (fx === 'adam_2') {
            setPillWarn(true);
            const tId = window.setTimeout(() => setPillWarn(false), 3800);
            hijackTimersRef.current.push(tId);
            return;
          }
          if (fx === 'adam_3') {
            setAdamHijackCount((c) => c + 1);
            setAdamHush(true);
            setParlorHeading('He is already here.');
            setInputLocked(true);
            setInputHijackGlow(true);
            setQuestion('');
            const scriptLine = "I will ask about Kartikey's work instead.";
            let idx = 0;
            const iv = window.setInterval(() => {
              idx += 1;
              setQuestion(scriptLine.slice(0, idx));
              if (idx >= scriptLine.length) {
                window.clearInterval(iv);
                const tEnd = window.setTimeout(() => {
                  setAdamHush(false);
                  setParlorHeading('Get in touch');
                  setInputHijackGlow(false);
                  setQuestion('');
                  setInputLocked(false);
                  void ctrlRef.current?.askMirror('Tell me about Kartikey projects');
                }, 2400);
                hijackTimersRef.current.push(tEnd);
              }
            }, 52);
            hijackTimersRef.current.push(iv);
          }
        },
      },
    }) as WorldController;
    ctrlRef.current = ctrl;
    return () => {
      hijackTimersRef.current.forEach((id) => {
        window.clearTimeout(id);
        window.clearInterval(id);
      });
      hijackTimersRef.current = [];
      ctrl.dispose();
      ctrlRef.current = null;
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('dossier-open', modalIdx >= 0);
    const onKey = (e: KeyboardEvent) => {
      if (modalIdx >= 0) {
        if (e.key === 'Escape') setModalIdx(-1);
        if (e.key === 'ArrowLeft')
          setModalIdx((i) => (i - 1 + PROJECT_ARTIFACTS.length) % PROJECT_ARTIFACTS.length);
        if (e.key === 'ArrowRight') setModalIdx((i) => (i + 1) % PROJECT_ARTIFACTS.length);
        return;
      }
      // Keyboard chapter shortcuts 1..5 when not typing in an input/textarea
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      const num = Number(e.key);
      if (num >= 1 && num <= STATIONS.length) {
        soundscape.playBrassClick();
        ctrlRef.current?.jumpToStation(STATIONS[num - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('dossier-open');
    };
  }, [modalIdx]);

  const handleJump = (id: StationId) => {
    soundscape.playBrassClick();
    ctrlRef.current?.jumpToStation(id);
  };

  const toggleReadAll = () => {
    soundscape.playParchment();
    setReadAllDiary((prev) => {
      const next = !prev;
      ctrlRef.current?.setReadAllDiary(next);
      return next;
    });
  };

  const handleMirrorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setQuestion('');
    void ctrlRef.current?.askMirror(q);
  };

  const handleCopyEmail = async () => {
    soundscape.playBrassClick();
    try {
      await navigator.clipboard.writeText(PROFILE.email);
    } catch {
      /* ignore */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="world-app" id="contactFooter">
      <LanternCursor />

      {/* Fullscreen Unified 3D WebGL World Canvas + Interactive Parting Card Fog */}
      <canvas ref={canvasRef} className="world-webgl-canvas" aria-label="Interactive 3D portfolio world" />
      <canvas ref={fogRef} className="world-fog-canvas" aria-hidden="true" />
      <canvas ref={boltRef} className="world-bolt-canvas" aria-hidden="true" />

      {/* Volumetric billowing Gray Fog preloader that parts cleanly outward once Act 0 is ready */}
      <FogCurtain label="Entering the World" ready={ready} />

      {/* Mobile-only graceful guidance banner (hidden on desktop >= 769px via CSS) */}
      {!mobileBannerDismissed ? (
        <div className="world-mobile-banner" role="region" aria-label="Mobile experience notice">
          <span>3D World is crafted for desktop.</span>
          <div className="world-mobile-actions">
            <Link href="/" className="world-mobile-classic">
              Open Classic ↗
            </Link>
            <button
              type="button"
              className="world-mobile-close"
              aria-label="Dismiss notice"
              onClick={() => setMobileBannerDismissed(true)}
            >
              ×
            </button>
          </div>
        </div>
      ) : null}

      {/* Persistent Top Navigation — always visible from second 0 so recruiters can jump straight to Projects or CV */}
      <nav className="portfolio-nav world-nav visible" aria-label="3D World navigation">
        {STATIONS.map((st) => (
          <button
            key={st.id}
            type="button"
            className={`portfolio-nav-btn${activeStation === st.id ? ' active' : ''}`}
            onClick={() => handleJump(st.id)}
          >
            {st.label}
          </button>
        ))}
        <span className="portfolio-nav-sep" aria-hidden="true" />
        <Link href="/" className="world-back-link" onClick={() => soundscape.playBrassClick()}>
          ← Classic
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
          aria-label={soundOn ? 'Mute tactile soundscape' : 'Enable tactile soundscape'}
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

      {/* Right-edge compass spine */}
      <aside className="world-compass" aria-label="World depth indicator">
        <div className="world-compass-track">
          <div className="world-compass-fill" style={{ height: `${Math.round(worldU * 100)}%` }} />
        </div>
        {STATIONS.map((st) => (
          <button
            key={st.id}
            type="button"
            className={`world-compass-dot${activeStation === st.id ? ' active' : ''}`}
            title={`${st.roman} · ${st.label}`}
            onClick={() => handleJump(st.id)}
          />
        ))}
      </aside>

      {/* STATION 0 HUD — MONUMENTAL HERO MATCHING CLASSIC / MAJESTY */}
      <section
        className="world-hud hud-card"
        style={{ opacity: weights.card }}
        aria-hidden={weights.card < 0.1}
      >
        <div className="hud-card-copy">
          <h1>
            {PROFILE.firstName}
            <br />
            {PROFILE.lastName}
          </h1>
          <div className="hud-card-sub">{PROFILE.role}</div>
        </div>

        <div className="hud-hero-actions" style={{ pointerEvents: weights.card > 0.35 ? 'auto' : 'none' }}>
          <button
            type="button"
            className="hud-enter-btn"
            onClick={() => handleJump('desk')}
          >
            Enter the Archive ↓
          </button>
          <button
            type="button"
            className="hud-enter-btn secondary"
            onClick={() => handleJump('archive')}
          >
            View Projects
          </button>
        </div>
      </section>

      {/* STATION 1 HUD — STUDY DESK (ABOUT) */}
      <section
        className="world-hud hud-desk"
        style={{ opacity: weights.desk }}
        aria-hidden={weights.desk < 0.1}
      >
        <div className="hud-desk-header">
          <div>
            <div className="hud-kicker">Chapter I · The Study</div>
            <p className="hud-sub">{PROFILE.headline}</p>
          </div>
          <div className="hud-desk-actions" style={{ pointerEvents: weights.desk > 0.35 ? 'auto' : 'none' }}>
            <span className="hud-ink-pct">{Math.round((readAllDiary ? 1 : diaryProgress) * 100)}% WRITTEN</span>
            <button type="button" className={`hud-pill-btn${readAllDiary ? ' active' : ''}`} onClick={toggleReadAll}>
              {readAllDiary ? 'Follow Scroll' : 'Read All'}
            </button>
          </div>
        </div>
      </section>

      {/* STATION 2 HUD — QUARRY MONOLITH (STACK) */}
      <section
        className="world-hud hud-quarry"
        style={{ opacity: weights.quarry }}
        aria-hidden={weights.quarry < 0.1}
      >
        <div className="hud-top-title">
          <div className="hud-kicker">Chapter II · The Quarry</div>
          <h2>Tools &amp; Stack</h2>
        </div>

        <div className="hud-quarry-bottom" style={{ pointerEvents: weights.quarry > 0.35 ? 'auto' : 'none' }}>
          <div className="hud-proof-deck">
            <span className="hud-proof-code">{activeTool ? activeTool.code : 'STACK INDEX'}</span>
            <div className="hud-proof-body">
              <strong>{activeTool ? activeTool.name : 'Select any tool to inspect usage'}</strong>
              <p>
                {activeTool
                  ? activeTool.proof
                  : 'Every tool below maps directly to shipped work across machine perception, information retrieval, and backend infrastructure.'}
              </p>
            </div>
            {activeTool ? <span className="hud-proof-pillar">{activeTool.pillarTitle}</span> : null}
          </div>

          <div className="hud-chip-row">
            {allTools.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`hud-chip${activeToolId === t.id ? ' active' : ''}`}
                onPointerEnter={() => setActiveToolId(t.id)}
                onClick={() => ctrlRef.current?.selectTool(t.id)}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* STATION 3 HUD — ARCHIVE FOLIO (PROJECTS WITH IMMEDIATE TECHNICAL EVIDENCE & DIRECT LINKS) */}
      <section
        className="world-hud hud-archive"
        style={{ opacity: weights.archive }}
        aria-hidden={weights.archive < 0.1}
      >
        <div className="hud-top-title">
          <div className="hud-kicker">Chapter III · The Archive</div>
          <h2>Projects</h2>
        </div>

        <div className="hud-archive-strip" style={{ pointerEvents: weights.archive > 0.35 ? 'auto' : 'none' }}>
          {PROJECT_ARTIFACTS.map((item, idx) => {
            const repoLink = item.links[0];
            const liveLink = item.links[1];
            return (
              <article
                key={item.id}
                className="hud-proj-card"
                onPointerEnter={() => ctrlRef.current?.hoverProject(idx)}
                onPointerLeave={() => ctrlRef.current?.hoverProject(-1)}
              >
                <div className="hud-proj-head">
                  <span className="hud-proj-code">{item.code}</span>
                  <span className="hud-proj-grade">{item.gradeFull}</span>
                </div>
                <strong>{item.title}</strong>
                <span className="hud-proj-sub">{item.subtitle}</span>
                <p className="hud-proj-summary">{item.cardSummary}</p>
                <p className="hud-proj-metric">{item.impactMetric}</p>
                <div className="hud-proj-footer">
                  <div className="hud-proj-direct">
                    {repoLink ? (
                      <a
                        href={repoLink.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hud-proj-link"
                        onClick={() => soundscape.playBrassClick()}
                      >
                        GitHub ↗
                      </a>
                    ) : null}
                    {liveLink ? (
                      <a
                        href={liveLink.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hud-proj-link"
                        onClick={() => soundscape.playBrassClick()}
                      >
                        Live Demo ↗
                      </a>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="hud-proj-cta"
                    onClick={() => {
                      soundscape.playParchment();
                      setModalIdx(idx);
                    }}
                  >
                    Dossier →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* STATION 4 HUD — PARLOR CONTACT & PROJECTED MIRROR OVERLAY */}
      <section
        className="world-hud hud-parlor"
        style={{ opacity: weights.parlor }}
        aria-hidden={weights.parlor < 0.1}
      >
        <div
          className={`hud-parlor-left${adamHush ? ' adam-hush' : ''}`}
          style={{ pointerEvents: weights.parlor > 0.35 ? 'auto' : 'none' }}
        >
          <div className="hud-kicker">Chapter IV · The Parlor</div>
          <h2 className={adamHush ? 'adam-written' : ''}>{parlorHeading}</h2>
          <div className="hud-avail">
            <span className="hud-avail-dot" />
            {PROFILE.availability}
          </div>

          <div className="hud-field-record" aria-label="Experience and credentials">
            {RECORD_ITEMS.map((rec) => (
              <div key={rec.id} className="hud-rec-cell">
                <span className="hud-rec-tag">{rec.tag}</span>
                <strong className="hud-rec-title">{rec.title}</strong>
                <span className="hud-rec-meta">{rec.meta}</span>
              </div>
            ))}
          </div>

          <div className="hud-contact-list">
            {CONTACT_LINKS.map((link) =>
              link.copyable ? (
                <div key={link.id} className="hud-c-row">
                  <div>
                    <span className="hud-c-label">{link.label}</span>
                    <span className="hud-c-val">{link.value}</span>
                  </div>
                  <button type="button" className="hud-c-act" onClick={handleCopyEmail}>
                    {copied ? 'Copied ✓' : link.actionLabel}
                  </button>
                </div>
              ) : (
                <a
                  key={link.id}
                  className="hud-c-row"
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => soundscape.playBrassClick()}
                >
                  <div>
                    <span className="hud-c-label">{link.label}</span>
                    <span className="hud-c-val">{link.value}</span>
                  </div>
                  <span className="hud-c-act">{link.actionLabel}</span>
                </a>
              )
            )}
          </div>

          <div className="hud-quick-ask">
            {QUICK_ASK_PILLS.map((p, i) => {
              const warnings = ['Do not ask.', 'Stop.', 'He hears.', 'Leave it.'];
              return (
                <button
                  key={p.label}
                  type="button"
                  className={`hud-chip${pillWarn ? ' adam-warn' : ''}`}
                  onClick={() => void ctrlRef.current?.askMirror(p.question)}
                >
                  {pillWarn ? warnings[i % warnings.length] : p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Screen-projected mirror reply (turns in 3D on glass & hides on backplate!) + FX + input bar */}
        <div ref={mirrorOverlayRef} className="world-mirror-anchor">
          {/* Screen-reader live mirror reply (visible text renders directly inside the 3D silver glass WebGL mesh!) */}
          <div ref={mirrorTextPlaneRef} className="world-mirror-sr-only" aria-live="polite">
            <div ref={mirrorMaskedWrapRef}>
              <p className={`world-mirror-reply tone-${mirrorTone}`}>{mirrorText}</p>
            </div>
          </div>
          <canvas ref={mirrorFxRef} className="world-mirror-fx" aria-hidden="true" />
          <form
            ref={mirrorFormRef}
            className="world-mirror-form"
            style={{ pointerEvents: weights.parlor > 0.35 ? 'auto' : 'none' }}
            onSubmit={handleMirrorSubmit}
            autoComplete="off"
          >
            <input
              ref={mirrorInputRef}
              type="text"
              className={inputHijackGlow ? 'author-hijack' : ''}
              value={question}
              disabled={inputLocked || mirrorPending}
              maxLength={240}
              onChange={(e) => {
                let v = e.target.value;
                if (adamHijackCount > 0 && /\badam\b/i.test(v)) {
                  v = v.replace(/\badam\b/gi, 'Kartikey');
                  setInputHijackGlow(true);
                  window.setTimeout(() => setInputHijackGlow(false), 750);
                }
                setQuestion(v);
              }}
              placeholder="Ask the mirror about Kartikey..."
              aria-label="Ask the mirror a question"
            />
            <button ref={mirrorSubmitRef} type="submit" disabled={inputLocked || mirrorPending}>
              {mirrorPending ? '…' : 'Ask'}
            </button>
          </form>
        </div>
      </section>

      {/* Exact Classic / Physical Aged Paper Dossier Modal (z-index: 60 so LanternCursor stays visible!) */}
      {activeProject ? (
        <div
          className="world-dossier-backdrop open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="worldDossierTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              soundscape.playParchment();
              setModalIdx(-1);
            }
          }}
        >
          <div className="paper-stack">
            <div className="paper-under" aria-hidden="true" />

            <svg className="clip-back" viewBox="0 0 36 32" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="worldClipWireDark" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#3E2D16" />
                  <stop offset="45%" stopColor="#8A6B37" />
                  <stop offset="100%" stopColor="#2D200E" />
                </linearGradient>
              </defs>
              <path
                d="M12.5 30 V12 C12.5 4.8 25.5 4.8 25.5 12 V30"
                stroke="url(#worldClipWireDark)"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M13 28 V12 C13 6 24.5 6 24.5 12 V28"
                stroke="rgba(244, 218, 162, 0.35)"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
            </svg>

            <article className="dossier-sheet">
              <div className="clip-pinch" aria-hidden="true" />

              <div className="dossier-content">
                <div className="dossier-top">
                  <span>
                    {activeProject.tab} · {activeProject.code}
                  </span>
                  <div className="dossier-nav">
                    <button
                      type="button"
                      className="paper-btn"
                      aria-label="Previous file"
                      onClick={() => {
                        soundscape.playParchment();
                        setModalIdx((modalIdx - 1 + PROJECT_ARTIFACTS.length) % PROJECT_ARTIFACTS.length);
                      }}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className="paper-btn"
                      aria-label="Next file"
                      onClick={() => {
                        soundscape.playParchment();
                        setModalIdx((modalIdx + 1) % PROJECT_ARTIFACTS.length);
                      }}
                    >
                      ›
                    </button>
                    <button
                      type="button"
                      className="paper-btn"
                      aria-label="Close document"
                      onClick={() => {
                        soundscape.playParchment();
                        setModalIdx(-1);
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>

                <div className="dossier-head-row">
                  <div>
                    <h2 id="worldDossierTitle">{activeProject.title}</h2>
                    <div className="dossier-subtitle">{activeProject.subtitle}</div>
                  </div>
                  <div className="rubber-stamp">
                    {activeProject.gradeFull}
                    <small>RECORDED {activeProject.year}</small>
                  </div>
                </div>

                {activeProject.impactMetric ? (
                  <div className="dossier-metric-strip">{activeProject.impactMetric}</div>
                ) : null}

                <div className="ink-rule" />

                <section className="exhibit-section" aria-label="Artifact Visual Exhibit">
                  <div className="exhibit-header">
                    <span className="exhibit-label">EXHIBIT A · VISUAL RECORD</span>
                  </div>
                  <div className="exhibit-mount">
                    <span className="photo-corner tl" />
                    <span className="photo-corner tr" />
                    <span className="photo-corner bl" />
                    <span className="photo-corner br" />
                    <div className="exhibit-viewport">
                      <img
                        className="exhibit-img"
                        src={activeProject.media.image}
                        alt={`${activeProject.title} Exhibit A capture`}
                      />
                    </div>
                  </div>
                  <div className="exhibit-caption">
                    <span>{activeProject.media.caption}</span>
                  </div>
                </section>

                <div className="dossier-grid">
                  <div className="dossier-block">
                    <h3>Premise &amp; Objective</h3>
                    <p>{activeProject.problem}</p>
                  </div>
                  <div className="dossier-block">
                    <h3>Architecture &amp; Mechanics</h3>
                    <p>{activeProject.architecture}</p>
                  </div>
                  <div className="dossier-block">
                    <h3>Observed Behavior</h3>
                    <p>{activeProject.outcome}</p>
                  </div>
                  <div className="dossier-block">
                    <h3>Instrumentation</h3>
                    <div className="stack-tags">
                      {activeProject.stack.map((s) => (
                        <span key={s}>{s}</span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="dossier-actions">
                  <div className="dossier-links">
                    {activeProject.links.map((l) => (
                      <a
                        key={l.href}
                        className="dossier-link"
                        href={l.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {l.label}
                      </a>
                    ))}
                  </div>
                  <div className="paper-signoff">— Archived by K. Gupta</div>
                </div>
              </div>
            </article>

            <svg className="clip-front" viewBox="0 0 36 82" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="worldBrassTube" x1="0" y1="0" x2="1" y2="0.15">
                  <stop offset="0%" stopColor="#5E4520" />
                  <stop offset="28%" stopColor="#C9A762" />
                  <stop offset="48%" stopColor="#FCEBC2" />
                  <stop offset="72%" stopColor="#A88240" />
                  <stop offset="100%" stopColor="#4A3416" />
                </linearGradient>
                <linearGradient id="worldBrassSpec" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFF7DE" stopOpacity="0.95" />
                  <stop offset="50%" stopColor="#E7C883" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#FFF2CC" stopOpacity="0.85" />
                </linearGradient>
              </defs>
              <path
                d="M8.5 67 V13 C8.5 5 26 5 26 13 V56 C26 63.5 14.5 63.5 14.5 56 V25 C14.5 19.5 21 19.5 21 25 V49"
                stroke="#362510"
                strokeWidth="5.0"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8.5 67 V13 C8.5 5 26 5 26 13 V56 C26 63.5 14.5 63.5 14.5 56 V25 C14.5 19.5 21 19.5 21 25 V49"
                stroke="url(#worldBrassTube)"
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M7.9 66 V13 C7.9 5.6 25.4 5.6 25.4 13 V55.5 C25.4 62.6 13.9 62.6 13.9 55.5 V25 C13.9 20.1 20.4 20.1 20.4 25 V48.5"
                stroke="url(#worldBrassSpec)"
                strokeWidth="1.05"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line x1="6.5" y1="19.5" x2="28" y2="19.5" stroke="rgba(20, 12, 5, 0.36)" strokeWidth="1.6" />
            </svg>
          </div>
        </div>
      ) : null}

      {/* Scroll Runway powering the continuous physical camera journey down & up */}
      <div className="world-scroll-runway" aria-hidden="true" />
    </div>
  );
}
