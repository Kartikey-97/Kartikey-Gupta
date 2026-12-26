export interface ArtifactLink {
  label: string;
  href: string;
}

export interface ArtifactMedia {
  /** Real README or live-site screenshot displayed inside the unsealed Dossier modal (Exhibit A). */
  image: string;
  /** Optional sepia copperplate patent engraving rendered onto the 3D leather folio paper cover. */
  coverImage?: string;
  embedUrl: string;
  caption: string;
}

export interface ProjectArtifact {
  id: string;
  tab: string;
  code: string;
  gradeShort: string;
  gradeFull: string;
  year: string;
  title: string;
  subtitle: string;
  cardSummary: string;
  impactMetric: string;
  glyphType: 'diamond' | 'triad' | 'star';
  media: ArtifactMedia;
  problem: string;
  architecture: string;
  outcome: string;
  stack: string[];
  links: ArtifactLink[];
}

export const PROJECT_ARTIFACTS: ProjectArtifact[] = [
  {
    id: 'phasesight',
    tab: 'ARTIFACT 0-01',
    code: 'FILE NO. 00-A',
    gradeShort: 'GRADE 0',
    gradeFull: 'GRADE 0 · LIVE',
    year: '2026',
    title: 'PhaseSight',
    subtitle: 'OPTICAL VIBRATION ANALYZER',
    cardSummary:
      'Contactless vibration diagnostics from standard cameras using Fourier phase correlation and Target/Anchor ego-motion rejection.',
    impactMetric:
      '168 FPS @ 1080p (8 sensors, CPU) · 0.001 px synthetic RMSE · 0.9865–0.9948 MAC vs. PCB accels',
    glyphType: 'star',
    media: {
      coverImage: '/assets/exhibit-phasesight.webp',
      image: '/assets/exhibit-phasesight-live.webp',
      embedUrl: 'https://phasesight.vercel.app/',
      caption: 'Fig. 01 — Real 1k FPS structural plate modal screening (0.0341 mm deflection at 93.75 Hz, Welch PSD).',
    },
    problem:
      'Wired DAQ/IEPE sensors ($500–$2,000+/channel) force machine shutdowns while commercial optical rigs cost $25k–$200k+. Most CV demos silently hallucinate health metrics under parallax, blur, or rolling-shutter skew.',
    architecture:
      'CPU-first Python scientific engine (48 modules) pairing Scharr structure-tensor gating, cubic B-spline ICGN_2D tracking, planar homographies, 3-tier Huber ego-motion rejection, Welch CSD/ODS, and JCGM uncertainty propagation — served via FastAPI + WebSockets to a Next.js 16 workstation.',
    outcome:
      '168 FPS @ 1080p H.264 (8 sensors, up to 229 FPS for 4 sensors) on M1 CPU inside a 225.9 MiB Docker container; 0.00083–0.00101 px RMSE on synthetic stress tests; 0.9865–0.9948 MAC vs. 200 Hz PCB accelerometers on real 25 FPS DSLR footage (PoliTo CAMELOT); 309/309 pytest checks passing.',
    stack: ['Python', 'FastAPI', 'Next.js 16', 'TypeScript', 'NumPy / SciPy', 'OpenCV'],
    links: [
      { label: 'Inspect Repository ↗', href: 'https://github.com/Kartikey-97/PhaseSight' },
      { label: 'Live Workstation ↗', href: 'https://phasesight.vercel.app/' },
    ],
  },
  {
    id: 'manaksetu',
    tab: 'ARTIFACT 1-04',
    code: 'FILE NO. 01-B',
    gradeShort: 'GRADE 1',
    gradeFull: 'GRADE 1 · LIVE',
    year: '2026',
    title: 'ManakSetu',
    subtitle: 'BIS COMPLIANCE INTELLIGENCE',
    cardSummary:
      'Audits procurement tenders against 1,017 indexed BIS standards using Qdrant Cloud, Gemini embeddings, and a 14-feature Random Forest classifier.',
    impactMetric:
      '4.1s live tender audit · 1,017 BIS standards · Automated gap, QCO & clause provenance',
    glyphType: 'diamond',
    media: {
      coverImage: '/assets/cover-manaksetu.webp',
      image: '/assets/exhibit-manaksetu-live.webp',
      embedUrl: 'https://project-manak-setu.vercel.app/',
      caption: 'Fig. 02 — Live ManakSetu tender audit mapping NIT #MCD-2024-LT-09 to 7 BIS standards & 3 flagged gaps.',
    },
    problem:
      '100+ page government procurement tenders bury mandatory Bureau of Indian Standards (BIS) clauses and QCO requirements. Naive full-document RAG misses minor clauses and risks citing obsolete or irrelevant standards.',
    architecture:
      'Procurement intelligence platform built on FastAPI, PostgreSQL, Qdrant Cloud, Gemini embeddings, and Scikit-Learn: indexes 1,017 technical-standard vectors, applies deterministic multi-signal reranking, scores applicability via a Random Forest classifier (14 retrieval and text-matching features with grouped validation), and pairs Gemini query understanding with schema-constrained structured reasoning.',
    outcome:
      '1,017 BIS technical standards indexed and searchable in Qdrant Cloud; grouped validation across requirement-standard pairs for applicability classification; automated compliance-gap and standard-currentness checks with clause-level evidence tracking.',
    stack: ['Python', 'FastAPI', 'PostgreSQL', 'Qdrant', 'Gemini API', 'Scikit-Learn'],
    links: [
      { label: 'Inspect Repository ↗', href: 'https://github.com/Kartikey-97/ManakSetu' },
      { label: 'Live Workspace ↗', href: 'https://project-manak-setu.vercel.app/' },
    ],
  },
  {
    id: 'cybermesh',
    tab: 'ARTIFACT 2-09',
    code: 'FILE NO. 02-C',
    gradeShort: 'GRADE 2',
    gradeFull: 'GRADE 2 · LIVE',
    year: '2026',
    title: 'CyberMesh',
    subtitle: 'ZERO-TRUST SERVICE MESH',
    cardSummary:
      'Zero-trust FastAPI service-mesh proxy enforcing RS256 identity verification, DPoP Proof-of-Possession, JTI replay protection, and in-flight revocation.',
    impactMetric:
      '+3.68 ms P99 proxy overhead · Blocks replay, forged tokens, SQLi, recon & lateral movement',
    glyphType: 'triad',
    media: {
      coverImage: '/assets/cover-cybermesh.webp',
      image: '/assets/exhibit-cybermesh-live.webp',
      embedUrl: 'https://cyber-mesh.vercel.app/',
      caption: 'Fig. 03 — Live Zero-Trust dashboard visualizing DPoP identities, topology, and real-time blocked threats.',
    },
    problem:
      'Internal microservice networks often rely on implicit perimeter trust, letting a single compromised container move laterally, replay stolen tokens, or abuse downstream endpoints without visibility.',
    architecture:
      'Async FastAPI zero-trust service-mesh proxy enforcing RS256 JWT identity verification, DPoP Proof-of-Possession signatures, JTI replay protection, and in-flight per-service revocation — paired with SSE telemetry, Dockerized services, and the published cybermesh-sdk on PyPI.',
    outcome:
      'Adds +3.68 ms P99 overhead versus direct service calls (4.90 ms total P99 on the DPoP verification path across 200 requests); blocks token replay, forged tokens, SQL injection, reconnaissance, and lateral movement across 7 simulated attack scenarios.',
    stack: ['Python', 'FastAPI', 'Docker', 'JWT (RS256)', 'DPoP', 'SSE'],
    links: [
      { label: 'Inspect Repository ↗', href: 'https://github.com/Kartikey-97/CyberMesh' },
      { label: 'Live Dashboard ↗', href: 'https://cyber-mesh.vercel.app/' },
    ],
  },
];
