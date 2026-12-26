'use client';

/**
 * Swappable Section Registry
 * --------------------------
 * Each portfolio slot is dynamically imported with `ssr: false` so vanilla
 * Three.js / Canvas2D stages stay completely isolated and easy to experiment with.
 */

import dynamic from 'next/dynamic';

export const ActiveHeroSection = dynamic(
  () => import('./hero/HeroSection').then((m) => m.HeroSection),
  { ssr: false }
);

export const ActiveAboutSection = dynamic(
  () => import('./about/AboutSection').then((m) => m.AboutSection),
  { ssr: false }
);

export const ActiveStackSection = dynamic(
  () => import('./stack/StackSection').then((m) => m.StackSection),
  { ssr: false }
);

export const ActiveProjectsSection = dynamic(
  () => import('./projects/ProjectsSection').then((m) => m.ProjectsSection),
  { ssr: false }
);

export const ActiveContactSection = dynamic(
  () => import('./contact/ContactSection').then((m) => m.ContactSection),
  { ssr: false }
);
