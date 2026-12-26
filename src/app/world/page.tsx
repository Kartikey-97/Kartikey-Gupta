import type { Metadata } from 'next';
import { WorldExperience } from '@/world/WorldExperience';

export const metadata: Metadata = {
  title: 'Kartikey Gupta | Backend & AI Systems',
  description:
    'Building reliable backend and AI systems across machine perception, information retrieval, and infrastructure — PhaseSight, ManakSetu, and CyberMesh.',
  openGraph: {
    title: 'Kartikey Gupta | Backend & AI Systems',
    description:
      'Building reliable backend and AI systems across machine perception, information retrieval, and infrastructure.',
    url: 'https://kartikey-gupta.vercel.app/world',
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

export default function WorldPage() {
  return <WorldExperience />;
}
