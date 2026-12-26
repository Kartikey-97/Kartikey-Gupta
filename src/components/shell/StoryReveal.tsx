'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

interface StoryRevealProps {
  children: ReactNode;
  className?: string;
}

/** Smooth one-shot scroll reveal for section headers/cards (never applied to sticky diary). */
export function StoryReveal({ children, className = '' }: StoryRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setEntered(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setEntered(true);
          io.disconnect();
        }
      },
      { threshold: 0.04, rootMargin: '60px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`story-reveal story-reveal-init${entered ? ' story-reveal-in' : ''}${className ? ` ${className}` : ''}`}
    >
      {children}
    </div>
  );
}
