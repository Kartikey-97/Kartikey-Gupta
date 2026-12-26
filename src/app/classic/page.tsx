import type { Metadata } from 'next';
import { ChapterSpine } from '@/components/shell/ChapterSpine';
import { FloatingNav } from '@/components/shell/FloatingNav';
import { FogCurtain } from '@/components/shell/FogCurtain';
import { LanternCursor } from '@/components/shell/LanternCursor';
import { LazySection } from '@/components/shell/LazySection';
import { StoryAtmosphere } from '@/components/shell/StoryAtmosphere';
import { WorldBackdrop } from '@/components/shell/WorldBackdrop';
import {
  ActiveAboutSection,
  ActiveContactSection,
  ActiveHeroSection,
  ActiveProjectsSection,
  ActiveStackSection,
} from '@/sections/registry';

export const metadata: Metadata = {
  title: 'Kartikey Gupta | Classic Edition',
  description:
    'Lightweight vertical edition of Kartikey Gupta’s backend and AI systems portfolio — PhaseSight, ManakSetu, and CyberMesh.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function ClassicPage() {
  return (
    <>
      <WorldBackdrop />
      <StoryAtmosphere />
      <FogCurtain />
      <LanternCursor />
      <FloatingNav />
      <ChapterSpine />

      <main className="portfolio-main">
        {/* 1. HERO: 3D Tarot Card + Spring-Physics Gray Fog (boots immediately) */}
        <div className="portfolio-section" id="sec-hero">
          <ActiveHeroSection />
        </div>

        <div className="hero-to-desk-fade" aria-hidden="true" />

        {/* 2. ABOUT: Aged Cotton-Rag Desk Diary + 3D Fountain Pen, Lantern & Clutter */}
        <LazySection id="sec-about" minHeight="100vh" label="Unfolding desk ledger">
          <ActiveAboutSection />
        </LazySection>

        {/* 3. STACK: Enlarged 3D Basalt-and-Gold Monolith (carries full-section quarry transition) */}
        <LazySection id="sec-tools" minHeight="84vh" label="Aligning instruments">
          <ActiveStackSection />
        </LazySection>

        {/* 4. PROJECTS: Retina-Sharp 3D Leather Folio (carries full-section archive transition) */}
        <LazySection id="sec-projects" minHeight="82vh" label="Unsealing folio">
          <ActiveProjectsSection />
        </LazySection>

        {/* 5. CONTACT: Enlarged Antique Silver Mirror (carries full-section parlor mirror ripples) */}
        <LazySection id="sec-contact" minHeight="78vh" label="Polishing silver">
          <ActiveContactSection />
        </LazySection>
      </main>
    </>
  );
}
