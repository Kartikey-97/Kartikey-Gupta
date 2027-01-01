'use client';

import { useState } from 'react';

// One continuous layer from server paint through hydration. The browser can
// composite the drift and parting even while WebGL is preparing its first frame.
export function FogCurtain({ ready }: { ready: boolean }) {
  const [finished, setFinished] = useState(false);
  if (finished) return null;
  return (
    <div className={`world-intro${ready ? ' parting' : ''}`} aria-hidden={ready}
      onAnimationEnd={event => {
        if (event.target === event.currentTarget) setFinished(true);
      }}>
      <div className="entry-mist" aria-hidden="true" />
      <span className="entry-status" role="status">Entering the archive</span>
    </div>
  );
}
