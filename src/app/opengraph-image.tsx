import { cardSize, renderCard } from '@/lib/share-card';

export const alt = 'Kartikey Gupta · Backend & AI Systems · Interactive 3D Portfolio';
export const size = cardSize;
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return renderCard();
}
