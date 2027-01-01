import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import type { ProjectArtifact } from '@/content/projects';

export const cardSize = { width: 1200, height: 630 };

export async function renderCard(project?: ProjectArtifact) {
  const art = project?.media.coverImage ?? '/assets/arcana-v4/share.webp';
  const width = project ? 456 : 336;
  const [image, font] = await Promise.all([
    sharp(join(process.cwd(), 'public', art)).resize(width).png().toBuffer(),
    readFile(join(process.cwd(), 'src/assets/InstrumentSerif-Regular.ttf')),
  ]);
  const gold = '#dfbd81';
  return new ImageResponse(
    <div style={{
      display: 'flex', width: '100%', height: '100%', padding: 24,
      background: 'radial-gradient(ellipse at 75% 40%, #443324, #171311 50%, #09090c 95%)',
      color: '#fff7e8', fontFamily: 'sans-serif',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        width: '100%', border: '1px solid #816844', padding: '0 56px',
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <div style={{ color: gold, fontSize: 20, letterSpacing: 4 }}>
            {project ? 'KARTIKEY GUPTA  ·  CASE STUDY' : 'THE FOOL  ·  INTERACTIVE 3D PORTFOLIO'}
          </div>
          <div style={{ fontFamily: 'Instrument', fontSize: project ? 113 : 124, marginTop: 30, lineHeight: 1.15 }}>
            {project?.title ?? 'Kartikey Gupta'}
          </div>
          <div style={{ color: gold, fontSize: project ? 25 : 38, marginTop: 12 }}>
            {project?.subtitle ?? 'Backend & AI Systems'}
          </div>
          <div style={{ width: 128, height: 1, background: '#947348', margin: '44px 0 26px' }} />
          <div style={{ fontSize: 25, color: '#e7dcca' }}>
            {project?.highlight ?? 'Open for internships'}
          </div>
        </div>
        <img src={`data:image/png;base64,${image.toString('base64')}`} width={width}
          alt="" style={{ border: '1px solid #b09058', borderRadius: 8 }} />
      </div>
    </div>,
    { ...cardSize, fonts: [{ name: 'Instrument', data: font, weight: 400, style: 'normal' }] }
  );
}
