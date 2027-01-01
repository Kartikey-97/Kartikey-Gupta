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
  pipeline: [string, string, string];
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
      'A clean signal can still be wrong if the camera moves.',
    brokeFirst:
      'When the camera shifted, the entire frame appeared to vibrate. Even the reference points I used to cancel that movement could be vibrating themselves.',
    refused:
      'I added checks for camera movement and unstable reference points before plotting a spectrum. If those checks fail, PhaseSight rejects the recording and explains why.',
    unfinished:
      'I want to test more hardware, especially when a surface moves toward the camera. That motion is harder to measure from a single view.',
    cardSummary:
      'Measures machine vibration from video and flags unreliable recordings.',
    highlight: '168 FPS at 1080p on an M1 CPU',
    impactMetric:
      '168 FPS at 1080p on M1 CPU (8 sensors) · 0.001 px RMSE on synthetic footage',
    glyphType: 'star',
    media: {
      coverImage: '/assets/exhibit-phasesight.webp',
      image: '/assets/exhibit-phasesight-live.webp',
      embedUrl: 'https://phasesight.vercel.app/',
      caption: 'PhaseSight measured 0.0341 mm of deflection at 93.75 Hz in this plate recording.',
    },
    problem:
      'Installing a wired sensor can mean stopping a machine. A video recording is easier to collect, but it mixes motion of the machine with motion of the camera.',
    architecture:
      'PhaseSight tracks small patches of the image at subpixel precision. It estimates camera motion from stable reference points, checks for parallax, then uses Welch spectral analysis to identify vibration frequencies. A FastAPI service streams the results to the workstation over WebSockets.',
    pipeline: ['Track points in video', 'Check camera motion', 'Measure vibration'],
    outcome:
      'With eight tracking points, the M1 CPU processed 168 frames per second of 1080p H.264 video. Synthetic tests with known motion gave 0.00083–0.00101 px RMSE. On real PoliTo CAMELOT footage, the measured mode shapes agreed with accelerometer data at 0.9865–0.9948 on the Modal Assurance Criterion, where 1 means a perfect match.',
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
      'I want to see the clause behind every recommendation.',
    brokeFirst:
      'When I used an entire tender as a single search query, repeated boilerplate drowned out the short technical requirements. Some documents ran to more than 100 pages.',
    refused:
      'I split the tender into requirements and kept the evidence for each match. The language model can summarize the clauses, but a recommendation needs a source and any missing evidence stays visible.',
    unfinished:
      'The next evaluation needs independently labelled real tenders, including cases where a newer standard has replaced an older one.',
    cardSummary:
      'Matches tender requirements to Indian standards and shows the supporting clauses.',
    highlight: '83.5% accuracy on synthetic pairs',
    impactMetric:
      // Held-out negative share = 1 - (1 - accuracy) / (1 - recall + recall * (1 / precision - 1)), using unrounded binary test metrics.
      '83.5% accuracy vs. 66.7% majority baseline · 74.0% F1 on synthetic pairs',
    glyphType: 'diamond',
    media: {
      coverImage: '/assets/cover-manaksetu.webp',
      image: '/assets/exhibit-manaksetu-live.webp',
      embedUrl: 'https://project-manak-setu.vercel.app/',
      caption: 'The audit links tender requirements to seven standards and flags three gaps.',
    },
    problem:
      'A procurement team needs to check which Bureau of Indian Standards (BIS) rules apply to each item. Two standards can use similar language and still cover different products.',
    architecture:
      'Gemini extracts individual requirements. Qdrant searches 1,017 indexed BIS standards, then a reranker orders the candidates. A Random Forest uses 14 features to estimate whether each standard applies. The report links recommendations to specific clauses.',
    pipeline: ['Extract requirements', 'Rank BIS standards', 'Check clause evidence'],
    outcome:
      'The Random Forest scored 83.5% accuracy and 74.0% F1 on held-out synthetic requirement–standard pairs. Always predicting “not applicable” scored 66.7% accuracy. The dataset contained 2,000 pairs across 642 requirements, with each requirement kept in one split.',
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
      'Knowing which service sent a request is only half the decision.',
    brokeFirst:
      'A token could carry a valid signature and still be used to reach an unrelated service. The proxy needed a separate decision for each destination.',
    refused:
      'I bound requests to a signing key and checked for replay. Each call also has to pass a policy check, and access can be revoked while the services keep running.',
    unfinished:
      'I want to measure how quickly new policies and revocations take effect under sustained load, especially when service clocks disagree.',
    cardSummary:
      'Checks who is calling each service and whether the request is allowed.',
    highlight: '+3.68 ms P99 proxy overhead',
    impactMetric:
      '+3.68 ms P99 vs. direct calls · Blocked replay, invalid tokens and lateral movement in simulation',
    glyphType: 'triad',
    media: {
      coverImage: '/assets/cover-cybermesh.webp',
      image: '/assets/exhibit-cybermesh-live.webp',
      embedUrl: 'https://cyber-mesh.vercel.app/',
      caption: 'The dashboard shows service connections, identities and blocked requests.',
    },
    problem:
      'Internal services often rely on a shared network boundary. If one service loses a credential, unrelated services may accept that credential too.',
    architecture:
      'An asynchronous FastAPI proxy checks signed identity tokens, proof of possession (DPoP) and replay identifiers. It evaluates access policies learned from service traffic and streams decisions to the dashboard. A Python SDK handles request signing.',
    pipeline: ['Verify identity', 'Check proof and policy', 'Forward or reject'],
    outcome:
      'Across 200 requests per path, CyberMesh added 3.68 ms at P99 compared with direct calls. In simulations, it blocked token replay, invalid tokens, lateral movement and rate-limit abuse. It flagged SQL injection and endpoint scans.',
    stack: ['Python', 'FastAPI', 'Docker', 'JWT (RS256)', 'DPoP', 'SSE'],
    links: [
      { label: 'Inspect Repository ↗', href: 'https://github.com/Kartikey-97/CyberMesh' },
      { label: 'Live Dashboard ↗', href: 'https://cyber-mesh.vercel.app/' },
    ],
  },
];
