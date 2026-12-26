'use client';

import { useEffect, useRef, useState } from 'react';

interface LazySectionProps {
  id: string;
  children: React.ReactNode;
  minHeight?: string;
  label?: string;
  rootMargin?: string;
}

/**
 * Defers mounting heavy WebGL section components until the user scrolls within
 * `rootMargin` (default 480px) of the section, keeping initial load and RAM lean.
 */
export function LazySection({
  id,
  children,
  minHeight = '72vh',
  label,
  rootMargin = '480px 0px 480px 0px',
}: LazySectionProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || booted) return;

    // If URL hash directly targets this section, boot immediately
    if (typeof window !== 'undefined' && window.location.hash === `#${id}`) {
      setBooted(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setBooted(true);
            io.disconnect();
            break;
          }
        }
      },
      { rootMargin, threshold: 0.01 }
    );
    io.observe(el);

    const onHash = () => {
      if (window.location.hash === `#${id}`) {
        setBooted(true);
        io.disconnect();
      }
    };
    window.addEventListener('hashchange', onHash);

    return () => {
      io.disconnect();
      window.removeEventListener('hashchange', onHash);
    };
  }, [booted, id, rootMargin]);

  return (
    <div ref={hostRef} className="portfolio-section" id={id}>
      {booted ? (
        children
      ) : (
        <div className="lazy-section-placeholder" style={{ minHeight }}>
          {label ? <span>{label}</span> : null}
        </div>
      )}
    </div>
  );
}
