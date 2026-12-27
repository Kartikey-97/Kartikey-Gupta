import type { Metadata } from 'next';
import { MobileEdition } from '@/components/MobileEdition';

export const metadata: Metadata = {
  title: 'Kartikey Gupta | Mobile Edition',
  description:
    'Mobile-tuned edition of Kartikey Gupta’s backend and AI systems portfolio — PhaseSight, ManakSetu, and CyberMesh.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function ClassicPage() {
  return <MobileEdition />;
}
