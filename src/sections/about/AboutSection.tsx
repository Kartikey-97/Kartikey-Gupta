'use client';

import { useEffect, useRef } from 'react';
import { DIARY_MARGIN_NOTES } from '@/content/diary';
import { mountAboutEngine } from './engine/mount-about';
import './about.css';

export function AboutSection() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = rootRef.current?.closest('#sec-about') as HTMLElement | null;
    if (!host) return;
    return mountAboutEngine(host);
  }, []);

  return (
    <div ref={rootRef}>
      <header className="section-prelude">
        <div>
          <div className="story-chapter-kicker">Chapter I · The Study</div>
          <p className="story-bridge-line">Below the fog, a desk still warm.</p>
          <h2>About Me</h2>
          <p className="about-sub-caption">
            CSE undergrad building LLM serving engines &amp; local-first tools.
          </p>
        </div>
        <div className="about-prelude-right">
          <div className="about-inline-ctrls">
            <button type="button" className="ctrl-btn" id="readAllBtn">
              Read All
            </button>
          </div>
          <p className="prelude-hint">Scroll slowly to write · Scrub back up to unwrite</p>
        </div>
      </header>

      <section className="diary-runway" id="diaryRunway" aria-label="Handwritten About Me Diary">
        <div className="diary-sticky" id="diarySticky">
          <div className="desk-stage" id="deskStage">
            <div className="sheet-stack" id="sheetStack">
              <div className="sheet-under" aria-hidden="true" />
              <canvas id="penCanvas" aria-hidden="true" />

              <article className="diary-sheet" id="diarySheet">
                <div className="lantern-wash" aria-hidden="true" />
                <div className="lantern-cold-wash" aria-hidden="true" />
                <div className="lantern-anchor" id="lanternAnchor" aria-hidden="true" />

                {/* Layout anchor for the real 3D faceted cut-glass & brass inkwell rendered on #penCanvas */}
                <div className="inkwell-rig" id="inkwellRig" aria-hidden="true" />

                <div className="diary-folio-bar">
                  <span id="folioDateCode">FOLIO ENTRY · LIVE</span>
                  <span>DESK LEDGER · IRON-GALL INK</span>
                </div>

                <div className="diary-grid">
                  <div className="diary-main" id="diaryMain">
                    <div className="diary-date" id="diaryDate" />
                    <div id="diaryBody" />

                    <div className="sig-wrap">
                      <svg
                        className="sig-svg"
                        id="sigSvg"
                        viewBox="0 0 320 90"
                        aria-label="Handwritten signature: Kartikey"
                      >
                        <path
                          id="sigPath"
                          className="sig-path"
                          d="
                            M 14 54 C 24 53, 36 52, 46 52
                            M 64 20 C 60 36, 56 54, 54 70
                            M 86 24 C 76 34, 65 44, 58 49 C 66 52, 74 60, 82 67
                            C 88 67, 94 52, 102 50 C 96 50, 91 58, 94 63 C 97 66, 104 60, 108 52 C 107 58, 108 64, 113 64
                            C 118 64, 122 54, 125 49 C 127 49, 130 51, 133 50 C 131 56, 132 64, 138 64
                            C 145 64, 152 44, 158 26 C 154 44, 150 61, 157 64 C 163 65, 169 57, 174 51 C 173 57, 174 63, 179 63
                            C 186 63, 194 42, 200 24 C 196 42, 192 56, 191 64
                            C 195 57, 204 49, 209 49 C 204 53, 199 56, 196 57 C 201 59, 206 64, 213 64
                            C 220 64, 227 56, 228 52 C 228 48, 222 49, 220 54 C 218 60, 224 65, 232 63
                            C 238 61, 242 54, 245 49 C 243 56, 245 62, 250 62 C 255 62, 260 55, 264 49
                            C 261 62, 257 78, 249 84 C 243 87, 242 79, 252 72 C 266 63, 286 58, 304 56
                            M 144 37 C 155 36, 166 35, 176 34
                          "
                        />
                      </svg>
                    </div>
                  </div>

                  <aside className="margin-col" aria-label="Margin notes">
                    {DIARY_MARGIN_NOTES.map((note) => (
                      <div
                        key={note.tag}
                        className={`margin-note${note.alt ? ' alt' : ''}`}
                        data-start={note.start}
                        data-end={note.end}
                      >
                        <span className="margin-text">{note.text}</span>
                        <svg className="margin-stroke" viewBox="0 0 180 14">
                          <path d={note.strokePath} />
                        </svg>
                      </div>
                    ))}

                    {/* Silent Click-Only Black Emperor Emblem Easter Egg */}
                    <div
                      className="black-emperor-egg"
                      id="blackEmperorEgg"
                      role="button"
                      tabIndex={0}
                      aria-label="Inked margin emblem"
                    >
                      <svg
                        className="black-emperor-svg"
                        viewBox="0 0 200 210"
                        fill="currentColor"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path d="M100 10 L108 26 L100 42 L92 26 Z" />
                        <path d="M90 30 L72 19 L76 34 L66 36 L78 46 L74 52 L88 47 L93 40 Z" />
                        <path d="M110 30 L128 19 L124 34 L134 36 L122 46 L126 52 L112 47 L107 40 Z" />
                        <path d="M100 45 L103 53 L111 56 L103 59 L100 67 L97 59 L89 56 L97 53 Z" />
                        <path d="M74 82 C62 66, 52 46, 48 26 C57 42, 66 56, 72 64 L76 54 C79 65, 81 74, 83 80 Z" />
                        <path d="M126 82 C138 66, 148 46, 152 26 C143 42, 134 56, 128 64 L124 54 C121 65, 119 74, 117 80 Z" />
                        <path d="M68 92 C48 82, 30 70, 14 54 C20 74, 28 92, 42 104 L30 104 C40 116, 50 124, 62 128 L52 132 C60 136, 67 136, 74 134 C65 120, 64 106, 68 92 Z" />
                        <path d="M132 92 C152 82, 170 70, 186 54 C180 74, 172 92, 158 104 L170 104 C160 116, 150 124, 138 128 L148 132 C140 136, 133 136, 126 134 C135 120, 136 106, 132 92 Z" />
                        <path d="M54 134 C42 134, 34 142, 37 152 C40 144, 48 142, 56 144 Z" />
                        <path d="M146 134 C158 134, 166 142, 163 152 C160 144, 152 142, 144 144 Z" />
                        <path d="M100 69 C78 69, 62 85, 62 106 C62 123, 72 136, 86 141 C77 132, 74 118, 78 104 C82 90, 95 82, 108 84 C122 86, 130 98, 127 112 C125 122, 118 130, 108 134 C126 132, 138 119, 138 104 C138 84, 122 69, 100 69 Z" />
                        <path d="M104 92 C94 92, 86 100, 88 111 C90 121, 101 127, 112 123 C119 120, 122 113, 120 106 C117 114, 110 117, 103 115 C97 113, 95 106, 98 101 C100 97, 105 96, 109 98 C108 94, 106 92, 104 92 Z" />
                        <path d="M90 88 L92.2 93 L97 95.2 L92.2 97.4 L90 102.4 L87.8 97.4 L83 95.2 L87.8 93 Z" />
                        <path d="M69 138 L52 174 L74 162 L85 186 L92 150 C83 148, 75 144, 69 138 Z" />
                        <path d="M131 138 L148 174 L126 162 L104 198 L108 150 C117 148, 125 144, 131 138 Z" />
                      </svg>
                    </div>
                  </aside>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      <button type="button" className="read-all-fab" id="readAllFab">
        Read Full Entry ↓
      </button>

      <div className="progress-rail" id="progressRail" aria-hidden="true">
        <span id="progressLabel">INKWELL</span>
        <div className="progress-track">
          <div className="progress-fill" id="progressFill" />
        </div>
        <span id="progressPct">0%</span>
      </div>
    </div>
  );
}
