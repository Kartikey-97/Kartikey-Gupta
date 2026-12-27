'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

const WorldExperience = dynamic(
  () => import('@/world/WorldExperience').then((m) => m.WorldExperience),
  { ssr: false }
);

const MobileEdition = dynamic(
  () => import('@/components/MobileEdition').then((m) => m.MobileEdition),
  { ssr: false }
);

/**
 * Serves the full 5-room 3D World on desktop (> 780px) and the tailored single-WebGL
 * Mobile Edition on phones/narrow tablets (<= 780px) — zero double WebGL boot!
 */
export function PortfolioEntry() {
  const [mode, setMode] = useState<'pending' | 'desktop' | 'mobile'>('pending');

  useEffect(() => {
    const isMobile = window.matchMedia('(max-width: 780px)').matches;
    setMode(isMobile ? 'mobile' : 'desktop');
  }, []);

  if (mode === 'mobile') return <MobileEdition />;
  if (mode === 'desktop') return <WorldExperience />;

  // Misty neutral pre-hydration frame matching FogCurtain (zero black flash!)
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background:
          'radial-gradient(ellipse 92% 86% at 50% 48%, #7e838c 0%, #585d66 44%, #31353e 78%, #1c1f26 100%)',
      }}
      aria-busy="true"
    />
  );
}
