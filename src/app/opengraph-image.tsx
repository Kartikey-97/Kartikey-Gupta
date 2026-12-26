import { ImageResponse } from 'next/og';

export const alt = 'Kartikey Gupta — Backend Architecture & AI Systems';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '54px 68px',
          background:
            'radial-gradient(ellipse 68% 72% at 50% 44%, #1e1812 0%, #100e10 52%, #07080a 100%)',
          color: '#f2ece2',
          position: 'relative',
          fontFamily: 'Georgia, serif',
        }}
      >
        {/* Outer & inner Victorian brass hairline border (explicit coords for Satori!) */}
        <div
          style={{
            position: 'absolute',
            top: '22px',
            right: '22px',
            bottom: '22px',
            left: '22px',
            border: '1.5px solid rgba(200, 169, 106, 0.48)',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '30px',
            right: '30px',
            bottom: '30px',
            left: '30px',
            border: '1px solid rgba(200, 169, 106, 0.20)',
            display: 'flex',
          }}
        />

        {/* Top Folio Kicker */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 16,
            letterSpacing: '0.28em',
            textTransform: 'uppercase',
            color: '#c8a96a',
            fontFamily: 'monospace',
          }}
        >
          <span>FOLIO 00 · THE FOOL · INTERACTIVE 3D PORTFOLIO</span>
          <span>OPEN FOR INTERNSHIPS</span>
        </div>

        {/* Center Monumental Title */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              fontSize: 92,
              lineHeight: 0.96,
              letterSpacing: '-0.02em',
              color: '#f7f2e8',
            }}
          >
            Kartikey Gupta
          </div>
          <div
            style={{
              fontSize: 22,
              letterSpacing: '0.32em',
              textTransform: 'uppercase',
              color: '#e4c889',
              fontFamily: 'monospace',
            }}
          >
            Backend Architecture · AI Systems · CSE
          </div>
          <div
            style={{
              fontSize: 24,
              color: 'rgba(237, 232, 223, 0.72)',
              maxWidth: 840,
              marginTop: 6,
            }}
          >
            Building reliable backend and AI systems across machine perception, information retrieval, and infrastructure.
          </div>
        </div>

        {/* Bottom 3 Proof Pillars */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(200, 169, 106, 0.24)',
            paddingTop: '22px',
            fontSize: 15,
            fontFamily: 'monospace',
            letterSpacing: '0.12em',
            color: 'rgba(237, 232, 223, 0.84)',
          }}
        >
          <div style={{ display: 'flex', gap: '28px' }}>
            <span>PHASESIGHT · 168 FPS @ 1080P</span>
            <span style={{ color: '#c8a96a' }}>·</span>
            <span>MANAKSETU · 1,017 BIS STANDARDS</span>
            <span style={{ color: '#c8a96a' }}>·</span>
            <span>CYBERMESH · +3.68MS P99 OVERHEAD</span>
          </div>
          <span style={{ color: '#c8a96a' }}>kartikey-gupta.vercel.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
