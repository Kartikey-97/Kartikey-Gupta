'use client';

import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';

import { FogCurtain } from './shell/FogCurtain';

const WorldExperience = lazy(async () => ({
  default: (await import('@/world/WorldExperience')).WorldExperience,
}));
const MobileEdition = lazy(async () => ({
  default: (await import('@/components/MobileEdition')).MobileEdition,
}));

// Keep the server-rendered edition available even if a scene or chunk fails.
class EditionBoundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export function PortfolioEntry({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'pending' | 'desktop' | 'mobile'>('pending');
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const [webglFailed, setWebglFailed] = useState(false);
  const onUnavailable = useCallback(() => setWebglFailed(true), []);
  useEffect(() => {
    const narrow = matchMedia('(max-width: 780px), (max-height: 540px)');
    const select = () => setMode(narrow.matches ? 'mobile' : 'desktop');
    select();
    narrow.addEventListener('change', select);
    return () => narrow.removeEventListener('change', select);
  }, []);

  const loading = <div className="folio-loading">{children}</div>;
  const mobile = mode === 'mobile' || webglFailed;
  return (
    <EditionBoundary fallback={children}>
      {!mobile && <FogCurtain label="Entering the World" ready={ready} />}
      <Suspense fallback={loading}>
        {mode === 'pending' ? loading : mobile ? (
          <MobileEdition />
        ) : (
          <WorldExperience onReady={onReady} onUnavailable={onUnavailable} />
        )}
      </Suspense>
    </EditionBoundary>
  );
}
