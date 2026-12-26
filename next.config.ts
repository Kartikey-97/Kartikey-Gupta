import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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

export default nextConfig;
