import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function nextConfig(phase: string): NextConfig {
  // A running dev server must not overwrite production route manifests.
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    // Imperative WebGL / Three.js stages mount onto dedicated DOM canvases;
    // StrictMode double-mount destroys & recreates WebGL contexts during dev.
    reactStrictMode: false,
    compress: true,
    poweredByHeader: false,
    images: {
      unoptimized: true,
    },
    experimental: {
      optimizePackageImports: ['three'],
    },
    async headers() {
      return [
        {
          source: '/assets/:path*',
          headers: [
            {
              key: 'Cache-Control',
              value: 'public, max-age=31536000, immutable',
            },
          ],
        },
      ];
    },
  };
}
