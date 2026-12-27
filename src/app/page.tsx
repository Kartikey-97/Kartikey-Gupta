import type { Metadata } from 'next';
import { PortfolioEntry } from '@/components/PortfolioEntry';

export const metadata: Metadata = {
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

export default function HomePage() {
  return <PortfolioEntry />;
}
