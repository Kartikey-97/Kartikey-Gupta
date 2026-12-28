import type { Metadata, Viewport } from 'next';
import {
  Charm,
  Cinzel,
  Cormorant_Garamond,
  DM_Sans,
  Instrument_Serif,
  JetBrains_Mono,
} from 'next/font/google';
import './globals.css';

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap',
});
const cinzel = Cinzel({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-cinzel',
  display: 'swap',
});
const cormorantGaramond = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant-garamond',
  display: 'swap',
});
const charm = Charm({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-charm',
  display: 'swap',
});
const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-dm-sans',
  display: 'swap',
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const fontClasses = [
  instrumentSerif.variable,
  cinzel.variable,
  cormorantGaramond.variable,
  charm.variable,
  dmSans.variable,
  jetbrainsMono.variable,
].join(' ');

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  metadataBase: new URL('https://kartikey-gupta.vercel.app'),
  title: 'Kartikey Gupta | Backend & AI Systems',
  description:
    'Building reliable backend and AI systems across machine perception, information retrieval, and infrastructure — PhaseSight, ManakSetu, and CyberMesh.',
  openGraph: {
    title: 'Kartikey Gupta | Backend & AI Systems',
    description:
      'Building reliable backend and AI systems across machine perception, information retrieval, and infrastructure.',
    url: 'https://kartikey-gupta.vercel.app',
    siteName: 'Kartikey Gupta',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kartikey Gupta | Backend & AI Systems',
    description:
      'Building reliable backend and AI systems across machine perception, information retrieval, and infrastructure.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#08090B',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fontClasses}>
      <head>
        <link rel="preload" as="image" media="(min-width: 781px) and (min-height: 541px)" href="/assets/fool-back.webp" type="image/webp" />
      </head>
      <body id="top">{children}</body>
    </html>
  );
}
