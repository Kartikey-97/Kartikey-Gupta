import type { Metadata } from 'next';
import { PROFILE, RECORD_ITEMS } from '@/content/profile';
import { PROJECT_ARTIFACTS } from '@/content/projects';
import './overview.css';

export const metadata: Metadata = {
  title: 'Kartikey Gupta · Portfolio overview',
  description: 'Engineering projects, results, experience and contact details for Kartikey Gupta.',
  alternates: { canonical: '/overview' },
};

// Keep this route entirely server rendered. No WebGL boot, curtain or scene dependencies.
export default function Overview() {
  return (
    <main className="overview">
      <nav aria-label="Portfolio">
        <a href="/">← Interactive edition</a>
        <a href={PROFILE.resumeUrl} target="_blank" rel="noopener noreferrer">Resume PDF ↗</a>
      </nav>
      <div className="overview-columns">
        <section>
          <div className="ov-label">{PROFILE.role}</div>
          <h1>Kartikey <em>Gupta</em></h1>
          <p>{PROFILE.headline}</p>
          <div className="ov-contact" id="contact">
            <strong>{PROFILE.availability}</strong>
            <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
            <a href={PROFILE.githubUrl}>GitHub ↗</a>
            <a href={PROFILE.linkedinUrl}>LinkedIn ↗</a>
          </div>
          <dl>
            {RECORD_ITEMS.map(item => (
              <div key={item.id}>
                <dt className="ov-label">{item.tag}</dt>
                <dd>{item.title}<small>{item.meta}</small></dd>
              </div>
            ))}
          </dl>
        </section>
        <section id="work">
          <h2 className="ov-label">Selected work</h2>
          {PROJECT_ARTIFACTS.map(item => (
            <article key={item.id}>
              <div>
                <h3><a href={`/work/${item.id}`}>{item.title} <span>→</span></a></h3>
                <p>{item.cardSummary}</p>
                <small>{item.highlight}</small>
                <div className="ov-links">
                  <a href={`/work/${item.id}`}>Case study</a>
                  <a href={item.links[0].href}>GitHub ↗</a>
                  <a href={item.media.embedUrl}>Live demo ↗</a>
                </div>
              </div>
              <img src={item.media.coverImage} alt="" width="160" height="90" />
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
