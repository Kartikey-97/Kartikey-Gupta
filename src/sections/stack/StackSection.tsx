'use client';

import { useEffect, useRef } from 'react';
import { StoryReveal } from '@/components/shell/StoryReveal';
import { mountStackEngine } from './engine/mount-stack';
import './stack.css';

export function StackSection() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = rootRef.current?.closest('#sec-tools') as HTMLElement | null;
    if (!host) return;
    return mountStackEngine(host);
  }, []);

  return (
    <div ref={rootRef}>
      <div className="storm-backdrop-wrap" aria-hidden="true">
        <canvas id="stormCanvas" />
      </div>

      <div className="page-shell">
        <StoryReveal>
          <header className="intro">
            <div>
              <div className="story-chapter-kicker">Chapter II · The Quarry</div>
              <p className="story-bridge-line">Beyond the study door, rain falls on older stone.</p>
              <h2>Tools &amp; Stack</h2>
            </div>
            <p className="lede">
              Core languages, ML frameworks, and backend infrastructure used across PhaseSight, ManakSetu, and CyberMesh.
            </p>
          </header>
        </StoryReveal>

        <div className="stage-wrap" id="slateStageWrap">
          <canvas id="slateCanvas" />
          <div className="fallback-banner" id="fallbackBanner">
            <img id="fallbackImg" src="/assets/slate-stele-pale.webp" alt="Chiseled Tools and Stack stone slab" />
            <div className="fallback-msg" id="fallbackMsg">
              WebGL context unavailable — close extra 3D preview tabs or reload.
            </div>
          </div>
        </div>

        <section className="proof-deck" aria-live="polite" aria-label="Selected tool usage proof">
          <span className="proof-badge" id="proofCode">
            STACK INDEX
          </span>
          <div className="proof-body">
            <h3 className="proof-title" id="proofTitle">
              Select any tool to inspect usage
            </h3>
            <p className="proof-line" id="proofLine">
              Every tool listed below maps directly to shipped work across machine perception, information retrieval, and backend infrastructure.
            </p>
          </div>
          <div className="proof-pillar" id="proofPillar" />
        </section>

        <div className="rune-chips" id="runeChips" role="list" />
      </div>
    </div>
  );
}
