import { PROJECT_ARTIFACTS } from '@/content/projects';
import { renderCard } from '@/lib/share-card';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return PROJECT_ARTIFACTS.map(({ id }) => ({ slug: id }));
}

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = PROJECT_ARTIFACTS.find(p => p.id === slug);
  return project ? renderCard(project) : new Response(null, { status: 404 });
}
