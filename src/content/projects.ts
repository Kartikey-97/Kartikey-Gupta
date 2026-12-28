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
  /** Single candid engineering rule that defines the project's judgment. */
  thesis: string;
  /** Honest engineering note: what broke or misled first. */
  brokeFirst: string;
  /** Deliberate constraint: what I refused to let the system do. */
  refused: string;
  /** Honest limitation: what still needs work before stronger claims. */
  unfinished: string;
  cardSummary: string;
  highlight: string;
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
    thesis:
      "I'd rather reject a recording than produce a confident but meaningless vibration measurement.",
    brokeFirst:
      "The first problem wasn't extracting vibration from video. It was knowing when the extracted motion was actually vibration and not camera drift, parallax, or a vibrating reference anchor. A signal could look completely clean while being physically wrong.",
    refused:
      "I didn't want to turn every pixel displacement into a physical claim or hand untrusted measurements to an ML layer. If the underlying camera motion or anchor stability fails gating, the recording gets rejected instead of plotted.",
    unfinished:
      'Next up is broader independent hardware validation, especially for out-of-plane motion and uncertainty calibration. The pipeline is getting good at flagging untrusted takes, and I want tighter uncertainty bounds before making wider metrology claims.',
    cardSummary:
      'Contactless vibration diagnostics built to reject camera drift, parallax, and bad anchors before trusting a single peak.',
    highlight: '168 FPS at 1080p on CPU',
    impactMetric:
      '168 FPS @ 1080p (8 sensors, CPU) · 0.001 px synthetic RMSE · 0.9865 to 0.9948 MAC vs. PCB accels',
    glyphType: 'star',
    media: {
      coverImage: '/assets/exhibit-phasesight.webp',
      image: '/assets/exhibit-phasesight-live.webp',
      embedUrl: 'https://phasesight.vercel.app/',
      caption: 'Fig. 01: Real 1k FPS structural plate modal screening (0.0341 mm deflection at 93.75 Hz, Welch PSD).',
    },
    problem:
      "Wired DAQ/IEPE sensors ($500 to $2,000+/channel) force machine shutdowns while commercial optical rigs cost $25k to $200k+. The harder flaw in most camera vibration demos isn't resolution. It's silently reporting fake frequencies when the camera shifts, parallax creeps in, or the reference anchor vibrates too.",
    architecture:
      'CPU-first Python engine (48 modules) built around skepticism before plotting: Scharr structure-tensor gating, cubic B-spline ICGN_2D tracking, planar homographies, 3-tier Huber Target/Anchor ego-motion rejection, Welch CSD/ODS, and JCGM uncertainty propagation, streamed over FastAPI and WebSockets to a Next.js 16 workstation.',
    outcome:
      '168 FPS @ 1080p H.264 (8 sensors, up to 229 FPS for 4 sensors) on M1 CPU inside a 225.9 MiB Docker container; 0.00083 to 0.00101 px RMSE on synthetic stress tests; 0.9865 to 0.9948 MAC vs. 200 Hz PCB accelerometers on real 25 FPS DSLR footage (PoliTo CAMELOT); 309/309 pytest checks passing.',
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
    thesis:
      "I didn't want the LLM deciding compliance just because it can write a convincing explanation.",
    brokeFirst:
      'Treating a 100+ page tender as one giant semantic query failed immediately: smaller technical requirements got buried under boilerplate. I had to split documents into individual requirements before matching them against the standards catalogue.',
    refused:
      'The LLM never declares a requirement compliant on prose alone. Recommendations stay tied to indexed BIS standards and exact clauses, and missing or uncertain evidence is surfaced explicitly instead of smoothed over.',
    unfinished:
      'I want a much larger labeled eval set built from real tender requirements and matching standards, especially around superseded standards, QCO applicability, and requirements that look semantically close but carry different compliance rules.',
    cardSummary:
      'Splits tenders into individual requirements and grounds every BIS standard recommendation in clause-level evidence and deterministic ranking.',
    highlight: '1,017 indexed BIS standards',
    impactMetric:
      '4.1s live tender audit · 1,017 BIS standards · Automated gap, QCO & clause provenance',
    glyphType: 'diamond',
    media: {
      coverImage: '/assets/cover-manaksetu.webp',
      image: '/assets/exhibit-manaksetu-live.webp',
      embedUrl: 'https://project-manak-setu.vercel.app/',
      caption: 'Fig. 02: Live ManakSetu tender audit mapping NIT #MCD-2024-LT-09 to 7 BIS standards and 3 flagged gaps.',
    },
    problem:
      'Government tenders bury mandatory Bureau of Indian Standards (BIS) clauses and QCO requirements across 100+ pages. Querying the whole document at once buries narrow technical clauses, and naive RAG happily cites outdated or irrelevant standards in confident prose.',
    architecture:
      'FastAPI, PostgreSQL, Qdrant Cloud, Gemini embeddings, and Scikit-Learn: decomposes tenders into discrete requirements, retrieves from 1,017 indexed BIS standard vectors, applies deterministic multi-signal reranking, scores applicability with a 14-feature Random Forest classifier (grouped validation), and restricts Gemini to structured extraction and grounded synthesis.',
    outcome:
      '4.1s live tender audit across 1,017 indexed BIS standards in Qdrant Cloud; grouped validation across requirement/standard pairs for applicability classification; automated compliance-gap and standard-currentness checks with explicit clause provenance.',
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
    thesis:
      'A valid JWT proves identity, not that a service should be allowed to reach everything else.',
    brokeFirst:
      'The early boundary to get right was separating authentication from authorization. Passing signature validation alone left lateral movement wide open between services that had no reason to talk to each other.',
    refused:
      "I didn't want another proxy that checks a JWT signature and labels itself zero-trust. Identity, DPoP proof-of-possession, replay protection, contextual policies, and live revocation all sit directly in the request path, and policies learn from observed traffic instead of relying purely on hand-maintained allowlists.",
    unfinished:
      'Next step is much harsher stress-testing of the learning-to-enforcement handoff: poisoned traffic patterns, replay bursts, clock skew, and concurrent revocation under heavy load before making stronger production-readiness claims.',
    cardSummary:
      'FastAPI zero-trust proxy keeping identity, DPoP proof-of-possession, replay checks, learned policies, and revocation directly in the request path.',
    highlight: '+3.68 ms P99 proxy overhead',
    impactMetric:
      '+3.68 ms P99 proxy overhead · Blocks replay, forged tokens, SQLi, recon & lateral movement',
    glyphType: 'triad',
    media: {
      coverImage: '/assets/cover-cybermesh.webp',
      image: '/assets/exhibit-cybermesh-live.webp',
      embedUrl: 'https://cyber-mesh.vercel.app/',
      caption: 'Fig. 03: Live Zero-Trust dashboard visualizing DPoP identities, topology, and real-time blocked threats.',
    },
    problem:
      'Internal microservice networks often rely on perimeter trust and plain bearer JWTs, meaning one compromised container can replay stolen tokens, talk laterally to unrelated services, and probe endpoints without immediate revocation.',
    architecture:
      'Async FastAPI zero-trust service-mesh proxy separating authentication from authorization on every hop: RS256 identity checks, DPoP Proof-of-Possession signatures, JTI replay protection, traffic-learned contextual policies, and in-flight per-service revocation, paired with SSE telemetry, Dockerized services, and the published cybermesh-sdk on PyPI.',
    outcome:
      'Adds +3.68 ms P99 overhead versus direct service calls (4.90 ms total P99 on the DPoP verification path across 200 requests); blocks token replay, forged tokens, SQL injection, reconnaissance, and lateral movement across 7 simulated attack scenarios.',
    stack: ['Python', 'FastAPI', 'Docker', 'JWT (RS256)', 'DPoP', 'SSE'],
    links: [
      { label: 'Inspect Repository ↗', href: 'https://github.com/Kartikey-97/CyberMesh' },
      { label: 'Live Dashboard ↗', href: 'https://cyber-mesh.vercel.app/' },
    ],
  },
];
