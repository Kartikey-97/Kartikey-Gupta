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
            <span>Portfolio</span>
          </Link>
          <span className="mono-code">
            {project.code} · {project.year}
          </span>
        </nav>

        <header className="mono-header">
          <div className="mono-kicker">
            <span>{project.subtitle}</span>
            <span className="mono-kicker-grade">{project.gradeFull}</span>
          </div>
          <h1 className="mono-title">{project.title}</h1>
          <p className="mono-thesis">&ldquo;{project.thesis}&rdquo;</p>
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

        {/* Pure text & links, no shrunk desktop screenshots */}
        <section className="mono-constraints" aria-label="Engineering constraints">
          <div className="mono-constraint">
            <span className="mono-label">I · What Misled First</span>
            <p>{project.brokeFirst}</p>
          </div>
          <div className="mono-constraint">
            <span className="mono-label">II · What I Refused to Do</span>
            <p>{project.refused}</p>
          </div>
          <div className="mono-constraint">
            <span className="mono-label">III · Still Unfinished</span>
            <p>{project.unfinished}</p>
          </div>
        </section>

        <section className="mono-mechanics" aria-label="System details">
          <div className="mono-block">
            <h2>Context &amp; Failure Surface</h2>
            <p>{project.problem}</p>
          </div>
          <div className="mono-block">
            <h2>System Mechanics</h2>
            <p>{project.architecture}</p>
          </div>
          <div className="mono-block">
            <h2>Measured Evidence</h2>
            <p>{project.outcome}</p>
          </div>
          <div className="mono-block">
            <h2>Instruments Used</h2>
            <div className="mono-tags">
              {project.stack.map((s) => (
                <span key={s}>{s}</span>
              ))}
            </div>
          </div>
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
