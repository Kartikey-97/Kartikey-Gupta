import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://kartikey-gupta.vercel.app'),
  title: 'Kartikey Gupta — Backend Architecture & AI Systems',
  description:
    'Interactive 3D portfolio of Kartikey Gupta — Backend Architecture, Optical Metrology (PhaseSight), Grounded RAG (ManakSetu), and Zero-Trust Infrastructure (CyberMesh).',
  openGraph: {
    title: 'Kartikey Gupta — Backend Architecture & AI Systems',
    description:
      'Interactive 3D portfolio — Optical Metrology (PhaseSight), Grounded RAG (ManakSetu), Zero-Trust Mesh (CyberMesh), and an AI Mirror powered by Neon pgvector + Gemini.',
    url: 'https://kartikey-gupta.vercel.app',
    siteName: 'Kartikey Gupta',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kartikey Gupta — Backend Architecture & AI Systems',
    description:
      'Backend Architecture, LLM Serving, Optical Diagnostics & Zero-Trust Systems.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#08090B',
};

const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Charm:wght@400;700&family=Cinzel:wght@500;600;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=DM+Sans:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600&display=swap';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href={GOOGLE_FONTS_HREF} rel="stylesheet" />
        <link rel="preload" as="image" href="/assets/fool-back.webp" type="image/webp" />
      </head>
      <body id="top">{children}</body>
    </html>
  );
}
