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
    impactMetric: '168 FPS CPU · 0.001 px RMSE · 309/309 tests · Hardware MAC 0.99',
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
      'Up to 168 FPS (8 sensors) on M1 CPU inside a 225.9 MiB Docker container; 0.00083–0.00101 px synthetic RMSE; 0.9865–0.9948 MAC vs 200 Hz PCB accelerometers on PoliTo CAMELOT (25 FPS DSLR); 309/309 pytest checks passing.',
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
      'Audits 100+ page government tenders against BIS standards via hybrid vector/BM25 retrieval and cross-encoder re-ranking.',
    impactMetric: 'Hybrid RAG · <1% hallucinations · Clause-cited QCO & tender audit',
    glyphType: 'diamond',
    media: {
      coverImage: '/assets/cover-manaksetu.webp',
      image: '/assets/exhibit-manaksetu-live.webp',
      embedUrl: 'https://project-manak-setu.vercel.app/',
      caption: 'Fig. 02 — Live ManakSetu tender audit mapping NIT #MCD-2024-LT-09 to 7 BIS standards & 3 flagged gaps.',
    },
    problem:
      '100+ page government procurement tenders bury mandatory Bureau of Indian Standards (BIS) clauses and QCO requirements. Naive full-document RAG misses minor clauses and risks citing obsolete or fabricated standards.',
    architecture:
      'Decoupled microservice RAG pipeline: React + Vite frontend on Vercel, FastAPI document gateway (PyMuPDF/DOCX/XLSX), and a dedicated inference service combining MiniLM embeddings, FAISS/pgvector/Qdrant hybrid retrieval, cross-encoder re-ranking, and Gemini API across 6 deterministic verification modules.',
    outcome:
      'Built for SIH PS 26108: granular requirement extraction boosts targeted retrieval accuracy (~45% est.), clause-level provenance keeps hallucinations under <1%, QCO/superseded conflicts flag in milliseconds, and strict JSON schemas guarantee deterministic UI output.',
    stack: ['Python', 'FastAPI', 'React', 'PostgreSQL / pgvector', 'FAISS / Qdrant', 'Gemini API'],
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
      'Async FastAPI zero-trust proxy enforcing 60s DPoP-bound JWTs, auto-learned service allowlists, and instant token revocation.',
    impactMetric: '≤15ms overhead · JWT + DPoP PoP · Auto-learned policies · PyPI SDK',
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
      'Lightweight async FastAPI zero-trust proxy + mini-CA issuing short-lived 60s JWTs with DPoP proof-of-possession signatures, 30s Learning Mode that auto-generates allowlists without YAML, weighted trust scoring (identity 0.4 · behavior 0.3 · context 0.3), SSE telemetry, and the published cybermesh-sdk on PyPI.',
    outcome:
      'Target proxy overhead ≤15 ms via in-memory checks; instant per-service revocation kill-switch invalidating unexpired tokens; automated 4-phase attack simulator (lateral movement, replay, forged PoP, rate abuse) visualized live in React.',
    stack: ['Python', 'FastAPI', 'JWT / DPoP', 'React', 'Docker', 'SSE'],
    links: [
      { label: 'Inspect Repository ↗', href: 'https://github.com/Kartikey-97/CyberMesh' },
      { label: 'Live Dashboard ↗', href: 'https://cyber-mesh.vercel.app/' },
    ],
  },
];
