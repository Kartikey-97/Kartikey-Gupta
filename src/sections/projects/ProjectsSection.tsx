'use client';

import { useEffect, useRef } from 'react';
import { StoryReveal } from '@/components/shell/StoryReveal';
import { mountProjectsEngine } from './engine/mount-projects';
import './projects.css';

export function ProjectsSection() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = rootRef.current?.closest('#sec-projects') as HTMLElement | null;
    if (!host) return;
    return mountProjectsEngine(host);
  }, []);

  return (
    <div ref={rootRef}>
      <div className="page-shell">
        <StoryReveal>
          <header className="intro">
            <div>
              <div className="story-chapter-kicker">Chapter III · The Archive</div>
              <p className="story-bridge-line">Out of the storm, three dossiers stay sealed under amber glass.</p>
              <h2>Projects</h2>
            </div>
            <p className="lede">
              Selected backend engines, local-first tools, and ML experiments tucked inside the archival leather folio. Grab the folio to turn it in 3D, draw any sheet to unseal, or scan the summary cards below.
            </p>
          </header>
        </StoryReveal>

        <div className="under-rule">Three Active Records · Folio 01</div>

        <div className="stage-wrap" id="folioStageWrap">
          <canvas id="folioCanvas" />
        </div>

        <div className="quick-index" id="quickIndex" role="list" />

        <div className="hint-row">
          <span>Grab &amp; drag folio to inspect</span>
          <span className="dot" aria-hidden="true" />
          <span>Hover paper to draw</span>
          <span className="dot" aria-hidden="true" />
          <span>Click sheet to unseal</span>
        </div>
      </div>

      {/* Physical Aged Paper Dossier Modal */}
      <div
        className="dialog-backdrop"
        id="dialogBackdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dossierTitle"
        aria-hidden="true"
      >
        <div className="paper-stack">
          <div className="paper-under" aria-hidden="true" />

          <svg className="clip-back" viewBox="0 0 36 32" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="clipWireDark" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#3E2D16" />
                <stop offset="45%" stopColor="#8A6B37" />
                <stop offset="100%" stopColor="#2D200E" />
              </linearGradient>
            </defs>
            <path
              d="M12.5 30 V12 C12.5 4.8 25.5 4.8 25.5 12 V30"
              stroke="url(#clipWireDark)"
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

          <div className="dossier-sheet" id="dossierPanel">
            <div className="clip-pinch" aria-hidden="true" />

            <div className="dossier-content">
              <div className="dossier-top">
                <span id="dossierCode">ARTIFACT 0-01 · FILE NO. 00-A</span>
                <div className="dossier-nav">
                  <button type="button" className="paper-btn" id="prevDossier" aria-label="Previous file">
                    ‹
                  </button>
                  <button type="button" className="paper-btn" id="nextDossier" aria-label="Next file">
                    ›
                  </button>
                  <button type="button" className="paper-btn" id="closeDossier" aria-label="Close document">
                    ×
                  </button>
                </div>
              </div>

              <div className="dossier-head-row">
                <div>
                  <h2 id="dossierTitle">PhaseSight</h2>
                  <div className="dossier-subtitle" id="dossierSubtitle">
                    OPTICAL VIBRATION ANALYZER
                  </div>
                </div>
                <div className="rubber-stamp" id="dossierStamp">
                  GRADE 0 · SEALED
                  <small>RECORDED 2026</small>
                </div>
              </div>

              <div className="dossier-metric-strip" id="dossierMetric" />

              <div className="ink-rule" />

              <section className="exhibit-section" aria-label="Artifact Visual Exhibit">
                <div className="exhibit-header">
                  <span className="exhibit-label" id="exhibitLabel">
                    EXHIBIT A · VISUAL RECORD
                  </span>
                  <div className="exhibit-controls" id="exhibitControls" />
                </div>

                <form className="url-bar" id="urlBar" noValidate>
                  <input
                    type="url"
                    className="url-input"
                    id="urlInput"
                    placeholder="https://your-project-demo.vercel.app"
                    autoComplete="off"
                  />
                  <button type="submit" className="url-submit">
                    Mount URL
                  </button>
                  <button type="button" className="url-cancel" id="urlCancel">
                    Cancel
                  </button>
                  <div className="url-err" id="urlErr">
                    Enter a valid http:// or https:// URL.
                  </div>
                </form>

                <div className="exhibit-mount">
                  <span className="photo-corner tl" />
                  <span className="photo-corner tr" />
                  <span className="photo-corner bl" />
                  <span className="photo-corner br" />
                  <div className="exhibit-viewport" id="exhibitViewport" />
                </div>
                <div className="exhibit-caption">
                  <span id="exhibitCaption">Fig. 01 — Mounted visual capture or live interactive embed.</span>
                  <span className="exhibit-note" id="exhibitNote" />
                  <input type="file" id="exhibitImagePicker" accept="image/*" hidden />
                </div>
              </section>

              <div className="dossier-grid">
                <div className="dossier-block">
                  <h3>Premise &amp; Objective</h3>
                  <p id="dossierProblem" />
                </div>
                <div className="dossier-block">
                  <h3>Architecture &amp; Mechanics</h3>
                  <p id="dossierArch" />
                </div>
                <div className="dossier-block">
                  <h3>Observed Behavior</h3>
                  <p id="dossierOutcome" />
                </div>
                <div className="dossier-block">
                  <h3>Instrumentation</h3>
                  <div className="stack-tags" id="dossierStack" />
                </div>
              </div>

              <div className="dossier-actions">
                <div className="dossier-links" id="dossierActions" />
                <div className="paper-signoff">— Archived by K. Gupta</div>
              </div>
            </div>
          </div>

          <svg className="clip-front" viewBox="0 0 36 82" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="brassTube" x1="0" y1="0" x2="1" y2="0.15">
                <stop offset="0%" stopColor="#5E4520" />
                <stop offset="28%" stopColor="#C9A762" />
                <stop offset="48%" stopColor="#FCEBC2" />
                <stop offset="72%" stopColor="#A88240" />
                <stop offset="100%" stopColor="#4A3416" />
              </linearGradient>
              <linearGradient id="brassSpec" x1="0" y1="0" x2="0" y2="1">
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
              stroke="url(#brassTube)"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M7.9 66 V13 C7.9 5.6 25.4 5.6 25.4 13 V55.5 C25.4 62.6 13.9 62.6 13.9 55.5 V25 C13.9 20.1 20.4 20.1 20.4 25 V48.5"
              stroke="url(#brassSpec)"
              strokeWidth="1.05"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="6.5" y1="19.5" x2="28" y2="19.5" stroke="rgba(20, 12, 5, 0.36)" strokeWidth="1.6" />
          </svg>
        </div>
      </div>
    </div>
  );
}
