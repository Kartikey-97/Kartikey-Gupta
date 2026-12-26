'use client';

import { useEffect, useRef } from 'react';
import { CONTACT_LINKS, PROFILE, RECORD_ITEMS } from '@/content/profile';
import { QUICK_ASK_PILLS } from '@/content/mirror-knowledge';
import { soundscape } from '@/engine/shared/soundscape';
import { StoryReveal } from '@/components/shell/StoryReveal';
import { mountContactEngine } from './engine/mount-contact';
import './contact.css';

export function ContactSection() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = rootRef.current?.closest('#sec-contact') as HTMLElement | null;
    if (!host) return;
    return mountContactEngine(host);
  }, []);

  return (
    <div ref={rootRef}>
      <canvas id="screenBoltCanvas" aria-hidden="true" />

      <footer className="contact-footer" id="contactFooter">
        <div className="footer-inner">
          <div className="footer-grid">
            <div className="footer-info">
              <StoryReveal>
                <div className="story-chapter-kicker">Chapter IV · The Parlor</div>
                <p className="story-bridge-line">At the end of the hall, silver waits for a polite question.</p>
                <h2 className="footer-heading" id="footerHeading">
                  Get in touch
                </h2>
              </StoryReveal>

              <div className="availability-pill">
                <span className="availability-dot" aria-hidden="true" />
                <span>{PROFILE.availability}</span>
              </div>

              <p className="footer-lede">
                Reach out directly for Backend or AI Systems roles — or ask the mirror about my projects, stack, and background.
              </p>

              <div className="field-record" aria-label="Experience and credentials">
                {RECORD_ITEMS.map((rec) => (
                  <div key={rec.id} className="record-cell">
                    <span className="record-tag">{rec.tag}</span>
                    <strong className="record-title">{rec.title}</strong>
                    <span className="record-meta">{rec.meta}</span>
                  </div>
                ))}
              </div>

              <div className="contact-links">
                {CONTACT_LINKS.map((link) =>
                  link.copyable ? (
                    <div key={link.id} className="c-row">
                      <div className="c-left">
                        <span className="c-label">{link.label}</span>
                        <span className="c-val" id="emailVal">
                          {link.value}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="c-act"
                        id="copyEmailBtn"
                        onClick={() => soundscape.playBrassClick()}
                      >
                        {link.actionLabel}
                      </button>
                    </div>
                  ) : (
                    <a
                      key={link.id}
                      className="c-row"
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => soundscape.playBrassClick()}
                    >
                      <div className="c-left">
                        <span className="c-label">{link.label}</span>
                        <span className="c-val">{link.value}</span>
                      </div>
                      <span className="c-act">{link.actionLabel}</span>
                    </a>
                  )
                )}
              </div>

              <div className="quick-wrap" id="quickWrap">
                <span className="quick-tag">Try asking:</span>
                {QUICK_ASK_PILLS.map((pill) => (
                  <button
                    key={pill.label}
                    type="button"
                    className="quick-pill"
                    data-q={pill.question}
                    data-orig={pill.label}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mirror-col">
              <div className="mirror-stage" id="mirrorStage">
                <div className="mirror-masked-wrap" id="mirrorMaskedWrap">
                  <canvas id="mirror3DCanvas" />

                  <div className="mirror-text-overlay" id="mirrorTextOverlay" aria-live="polite">
                    <div className="mirror-text-inner">
                      <p className="mirror-reply" id="mirrorReply">
                        Ask what you wish to know about Kartikey&apos;s projects, stack, or background.
                      </p>
                    </div>
                  </div>
                </div>
                <canvas id="mirrorFxCanvas" className="mirror-fx-canvas" aria-hidden="true" />
              </div>

              <form className="mirror-form" id="mirrorForm" autoComplete="off">
                <input
                  type="text"
                  className="mirror-input"
                  id="mirrorInput"
                  maxLength={240}
                  placeholder="Ask the mirror about Kartikey..."
                  aria-label="Ask the mirror a question"
                />
                <button type="submit" className="mirror-submit" id="mirrorSubmit">
                  Ask
                </button>
              </form>
            </div>
          </div>

          <div className="footer-bar">
            <span>{PROFILE.footerTagline}</span>
            <span>Backend Architecture · AI Systems · {PROFILE.availability}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
