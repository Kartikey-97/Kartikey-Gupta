import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PROJECT_ARTIFACTS } from '@/content/projects';
import { EditorialArrow } from '@/components/EditorialArrow';
import '@/components/work-monograph.css';

interface WorkPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return PROJECT_ARTIFACTS.map((p) => ({ slug: p.id }));
}

export async function generateMetadata({ params }: WorkPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = PROJECT_ARTIFACTS.find((p) => p.id === slug);
  if (!project) return { title: 'Case study unavailable' };
  const title = `${project.title} | ${project.subtitle} | Kartikey Gupta`;
  const description = project.cardSummary;
  const url = `/work/${project.id}`;
  const images = [{ url: `/share/${project.id}`, width: 1200, height: 630, alt: `${project.title} · ${project.highlight}` }];
  return {
    title, description, alternates: { canonical: url },
    openGraph: { title, description, url, images, type: 'article', siteName: 'Kartikey Gupta' },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export default async function WorkMonographPage({ params }: WorkPageProps) {
  const { slug } = await params;
  const idx = PROJECT_ARTIFACTS.findIndex((p) => p.id === slug);
  if (idx < 0) notFound();

  const project = PROJECT_ARTIFACTS[idx];
  const nextProject = PROJECT_ARTIFACTS[(idx + 1) % PROJECT_ARTIFACTS.length];

  return (
    <main className="mono-page">
      <article className="mono-shell">
        <nav className="mono-topbar" aria-label="Monograph navigation">
          <Link href="/#work" className="mono-back mono-with-arrow">
            <EditorialArrow dir="left" />
            <span>All projects</span>
          </Link>
          <Link className="mono-back" href="/overview">Quick view</Link>
          <span className="mono-code">
            {project.code} · {project.year}
          </span>
        </nav>

        <header className="mono-header">
          <div className="mono-kicker">
            <span>{project.subtitle}</span>
          </div>
          <h1 className="mono-title">{project.title}</h1>
          <p className="mono-thesis">{project.cardSummary}</p>
          <div className="mono-actions">
            {project.links.map((l, i) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className={i === 0 ? 'mono-btn ghost mono-with-arrow' : 'mono-btn mono-with-arrow'}
              >
                <span>{l.label.replace(/\s*↗\s*$/, '')}</span>
                <EditorialArrow dir="ne" />
              </a>
            ))}
          </div>
        </header>

        <div className="mono-metric-band">{project.impactMetric}</div>

        <figure className="mono-exhibit">
          <a href={project.media.image} target="_blank" rel="noopener noreferrer"
            aria-label={`Open the full ${project.title} screenshot in a new tab`}>
            <img src={project.media.image} alt={project.media.caption}
              width={1280} height={project.id === 'phasesight' ? 800 : 720} />
          </a>
          <figcaption>{project.media.caption}</figcaption>
        </figure>

        <section className="mono-design">
          <h2>How it works</h2>
          <ol className="mono-pipeline">
            {project.pipeline.map((step, i) => (
              <li key={step}>
                <span aria-hidden="true">0{i + 1}</span>
                {step}
                {i < project.pipeline.length - 1 && <EditorialArrow dir="right" />}
              </li>
            ))}
          </ol>
          <p>{project.architecture}</p>
        </section>

        <section className="mono-reasoning">
          <h2>What went wrong</h2>
          <p>{project.brokeFirst}</p>
          <h2>What I changed</h2>
          <p>{project.refused}</p>
        </section>

        <section className="mono-evidence">
          <h2>Results</h2>
          <p>{project.outcome}</p>
          <h2>What I’d test next</h2>
          <p>{project.unfinished}</p>
          <h2>Tech stack</h2>
          <p>{project.stack.join(' · ')}</p>
        </section>

        <footer className="mono-next">
          <div>
            <span className="mono-next-label">Next case study</span>
            <Link href={`/work/${nextProject.id}`} className="mono-next-link mono-with-arrow">
              <span>{nextProject.title}</span>
              <EditorialArrow dir="right" />
            </Link>
          </div>
          <Link href="/#contact" className="mono-back mono-with-arrow">
            <span>Contact</span>
            <EditorialArrow dir="ne" />
          </Link>
        </footer>
      </article>
    </main>
  );
}
