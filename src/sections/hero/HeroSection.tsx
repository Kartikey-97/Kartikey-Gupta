'use client';

import { useEffect } from 'react';
import { PROFILE } from '@/content/profile';
import { soundscape } from '@/engine/shared/soundscape';
import { mountHeroEngine } from './engine/mount-hero';
import './hero.css';

const IS_DEV = process.env.NODE_ENV !== 'production';

export function HeroSection() {
  useEffect(() => {
    return mountHeroEngine({ isDev: IS_DEV });
  }, []);

  return (
    <>
      <canvas id="card" className="stage-canvas" />
      <canvas id="fog" className="stage-canvas" />

      <section className="hero-runway" id="heroRunway" aria-label="Hero Tarot Card">
        <div className="hero-sticky">
          <div className="hint" id="hint">
            move to part the fog
          </div>

          <div className="hero-copy" id="heroCopy">
            <h1 id="heroTitle">
              {PROFILE.firstName}
              <br />
              {PROFILE.lastName}
            </h1>
            <div className="sub" id="heroSub">
              {PROFILE.role}
            </div>
          </div>

          <a
            className="enter-btn"
            id="enterBtn"
            href="#sec-about"
            onClick={() => soundscape.playBrassClick()}
          >
            [ Enter the Archive ↓ ]
          </a>
        </div>
      </section>

      {IS_DEV ? (
        <>
          <div className="drop-overlay" id="dropOverlay" role="dialog" aria-modal="true" aria-label="Card artwork loader">
            <div className="drop-panel">
              <h2>Card Artwork Loader</h2>
              <p>Dev-only local texture loader. Press T for the live shader tuner.</p>
              <div className="drop-status" id="dropStatus">Checking assets…</div>
              <div className="drop-actions">
                <label className="drop-btn">
                  Load Front
                  <input type="file" id="frontFileInput" accept="image/*" hidden />
                </label>
                <label className="drop-btn">
                  Load Back
                  <input type="file" id="backFileInput" accept="image/*" hidden />
                </label>
                <button type="button" className="drop-btn" id="closeDropBtn">Close</button>
              </div>
            </div>
          </div>

          <aside className="tuner" id="tuner" aria-label="Dev shader tuner">
            <div className="tuner-head">
              <span>Tarot Tuner (T)</span>
              <div className="tuner-head-btns">
                <button type="button" id="tFlipBtn">Flip</button>
                <button type="button" id="tLoadBtn">Assets</button>
              </div>
            </div>
            <div className="tuner-row">
              <label htmlFor="presetSelect">Front Preset</label>
              <select id="presetSelect" defaultValue="illustrated">
                <option value="illustrated">Illustrated Seer</option>
              </select>
            </div>
            <div className="tuner-row">
              <label htmlFor="tDisp">Relief Depth</label>
              <input id="tDisp" type="range" min="0" max="0.08" step="0.002" defaultValue="0.022" />
            </div>
            <div className="tuner-row">
              <label htmlFor="tNormal">Normal Strength</label>
              <input id="tNormal" type="range" min="0" max="6" step="0.1" defaultValue="2.4" />
            </div>
            <div className="tuner-row">
              <label htmlFor="tEnv">Env Reflection</label>
              <input id="tEnv" type="range" min="0.5" max="3.5" step="0.05" defaultValue="2.0" />
            </div>
            <div className="tuner-row">
              <label htmlFor="tLight">Key Light</label>
              <input id="tLight" type="range" min="10" max="60" step="1" defaultValue="32" />
            </div>
            <div className="tuner-row">
              <label htmlFor="tOuterFog">Outer Fog</label>
              <input id="tOuterFog" type="range" min="0" max="1.6" step="0.04" defaultValue="0.96" />
            </div>
            <div className="tuner-row">
              <label htmlFor="tCardFog">Card Fog</label>
              <input id="tCardFog" type="range" min="0" max="1.6" step="0.04" defaultValue="0.34" />
            </div>
            <div className="tuner-row">
              <label htmlFor="tNameFog">Name Fog</label>
              <input id="tNameFog" type="range" min="0" max="1.6" step="0.04" defaultValue="0.12" />
            </div>
          </aside>
        </>
      ) : null}
    </>
  );
}
