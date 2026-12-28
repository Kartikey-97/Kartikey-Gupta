import { PROFILE } from '@/content/profile';
import { PROJECT_ARTIFACTS } from '@/content/projects';
import { PortfolioEntry } from '@/components/PortfolioEntry';

export default function HomePage() {
  return (
    <PortfolioEntry>
      <main className="folio-lite">
        <p>Backend &amp; AI Systems · {PROFILE.availability}</p>
        <h1>{PROFILE.name}</h1>
        <p>{PROFILE.headline}</p>
        <nav aria-label="Quick links">
          <a href={PROFILE.resumeUrl}>Resume ↗</a>
          <a href={PROFILE.linkedinUrl}>LinkedIn ↗</a>
          <a href={PROFILE.githubUrl}>GitHub ↗</a>
        </nav>
        <h2 id="work">Selected work</h2>
        {PROJECT_ARTIFACTS.map(project => (
          <article key={project.id}>
            <h3><a href={`/work/${project.id}`}>{project.title} ↗</a></h3>
            <p>{project.cardSummary}</p>
            <small>{project.highlight}</small>
          </article>
        ))}
        <footer id="contact">
          <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
          <a href="/">Open interactive edition</a>
        </footer>
      </main>
    </PortfolioEntry>
  );
}
