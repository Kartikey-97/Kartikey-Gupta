export interface KnowledgeChunk {
  id: string;
  title: string;
  category: 'profile' | 'education' | 'experience' | 'project' | 'stack' | 'achievements' | 'certifications' | 'contact';
  source_url: string | null;
  tags: string[];
  content: string;
  answer: string;
}

export interface QuickAskPill {
  label: string;
  question: string;
}

// 3-tier RAG endpoint: Hybrid Neon pgvector + BM25 RRF + Gemini -> Zero-DB BM25 + Gemini -> Local BM25 fallback (always HTTP 200)
export const MIRROR_API_ENDPOINT: string | null = '/api/arrodes';

export const QUICK_ASK_PILLS: QuickAskPill[] = [
  { label: 'Internship', question: 'Tell me about Kartikey’s internship experience' },
  { label: 'PhaseSight', question: 'Tell me about PhaseSight' },
  { label: 'ManakSetu', question: 'What is ManakSetu?' },
  { label: 'CyberMesh', question: 'What is CyberMesh?' },
  { label: 'Tech stack', question: "What is Kartikey's tech stack?" },
];

export const ADAM_WARNING_PILLS = ['Do not ask.', 'Stop.', 'He hears.', 'Leave it.'];

export const KNOWLEDGE_CHUNKS: KnowledgeChunk[] = [
  {
    id: 'experience-technoledge',
    title: 'Software Engineering Intern at Technoledge India Pvt. Ltd.',
    category: 'experience',
    source_url: '/resume.pdf',
    tags: [
      'experience', 'internship', 'intern', 'technoledge', 'work', 'company', 'job', 'django',
      'pymupdf', 'pdfplumber', 'fsm', 'finite-state', 'spatial-shielding', 'spacy', 'ner',
      'resume', 'parser', 'parsing', 'serverless', 'backend',
    ],
    content:
      'Kartikey Gupta worked as a Software Engineering Intern at Technoledge India Pvt. Ltd. (Apr 2026 to Jun 2026, India). He architected a deterministic resume parsing engine using PyMuPDF and pdfplumber to extract structured data from complex multi-column resumes without LLM-based parsing, engineered a finite-state machine (FSM) and spatial-shielding layout segmentation integrated with spaCy NER for structured entity extraction, and migrated the pipeline into a production Django backend with strict JSON schemas and serverless deployment optimizations.',
    answer:
      'Kartikey interned as a Software Engineering Intern at Technoledge India (Apr to Jun 2026), building a deterministic PyMuPDF/pdfplumber + FSM + spaCy NER resume parser and migrating it into a serverless-ready production Django backend.',
  },
  {
    id: 'education-abes',
    title: 'Education: ABES Engineering College (B.Tech CSE)',
    category: 'education',
    source_url: '/resume.pdf',
    tags: [
      'education', 'college', 'university', 'degree', 'btech', 'b.tech', 'cse', 'abes', 'aktu',
      'cgpa', 'gpa', 'grades', 'marks', 'score', 'graduation', '2028', 'student', 'undergrad',
    ],
    content:
      'Kartikey Gupta is pursuing a B.Tech in Computer Science and Engineering (CSE) at ABES Engineering College (AKTU), expected graduation June 2028, with a CGPA of 8.05/10.',
    answer:
      'He is pursuing a B.Tech in Computer Science and Engineering (CSE) at ABES Engineering College (AKTU, expected Jun 2028) with an 8.05/10 CGPA.',
  },
  {
    id: 'phasesight-overview',
    title: 'PhaseSight: Optical Vibration-Screening Workstation',
    category: 'project',
    source_url: 'https://github.com/Kartikey-97/PhaseSight',
    tags: [
      'phasesight', 'vibration', 'optical', 'metrology', 'camera', 'webcam', 'rtsp', 'video',
      'fourier', 'phase', 'correlation', 'roi', 'anchor', 'opencv', 'scipy', 'sqlite', 'nextjs',
      'fault', 'diagnostics', 'icgn', 'ods', 'modal', 'prasunex',
    ],
    content:
      'PhaseSight (Python, OpenCV, SciPy, NumPy, FastAPI, Next.js 16, SQLite; live at phasesight.vercel.app) is a local, non-contact optical vibration-screening workstation converting webcam, RTSP, and high-speed video into auditable displacement and modal measurements. Its 48-module Python engine combines Scharr structure-tensor gating, cubic B-spline ICGN_2D and Fourier phase-correlation sub-pixel tracking, Target and stationary Anchor ROIs with 3-tier Huber ego-motion rejection, planar homography calibration, Welch CSD/ODS modal analysis, JCGM uncertainty propagation, measurement-reliability gates (signal quality, frequency bounds, correlation, jitter, anchor contamination), and evidence-backed AI fault hypotheses.',
    answer:
      'PhaseSight is a Python/FastAPI/Next.js optical vibration workstation using Fourier phase correlation, cubic B-spline ICGN_2D tracking, Target/Anchor ROI ego-motion rejection, and Welch ODS, hitting 168 FPS @ 1080p on CPU and 0.9865 to 0.9948 MAC vs. PCB accelerometers.',
  },
  {
    id: 'phasesight-metrics',
    title: 'PhaseSight: Benchmarks & Verification',
    category: 'project',
    source_url: 'https://phasesight.vercel.app/',
    tags: [
      'phasesight', 'benchmark', 'benchmarks', 'fps', 'rmse', 'accuracy', 'mac', 'pytest',
      'tests', 'cpu', 'docker', 'performance', 'metrics', 'numbers', 'results',
    ],
    content:
      'PhaseSight runs CPU-first at 168 FPS on 1080p H.264 footage (8 sensors, up to 229 FPS for 4 sensors) inside a 225.9 MiB Docker container, achieves 0.00083 to 0.00101 px RMSE on synthetic benchmarks, matches 200 Hz PCB accelerometers at 0.9865 to 0.9948 MAC on real 25 FPS DSLR footage (PoliTo CAMELOT), and passes 309/309 automated pytest checks.',
    answer:
      'PhaseSight hits 168 FPS at 1080p on CPU (8 sensors, 225.9 MiB container), 0.00083 to 0.00101 px synthetic RMSE, 0.9865 to 0.9948 MAC vs. 200 Hz PCB accelerometers on real 25 FPS DSLR footage, and 309/309 passing tests.',
  },
  {
    id: 'manaksetu-overview',
    title: 'ManakSetu: BIS Procurement Compliance Intelligence',
    category: 'project',
    source_url: 'https://github.com/Kartikey-97/ManakSetu',
    tags: [
      'manaksetu', 'bis', 'sih', 'procurement', 'tender', 'compliance', 'qdrant', 'gemini',
      'embeddings', 'vectors', 'rag', 'reranking', 'qco', 'postgresql', 'fastapi', 'standards',
      'hallucination', 'provenance',
    ],
    content:
      'ManakSetu (FastAPI, PostgreSQL, Qdrant, Gemini, Scikit-Learn; built for SIH PS 26108, live at project-manak-setu.vercel.app) is a procurement intelligence platform built on Qdrant Cloud and Gemini embeddings. It indexes 1,017 technical-standard vectors, reranks results with deterministic multi-signal scoring, runs compliance-gap and standard-currentness checks with clause-level evidence tracking, and pairs Gemini query understanding with schema-constrained structured reasoning.',
    answer:
      'ManakSetu is an AI procurement & BIS compliance platform (FastAPI, Qdrant Cloud, Gemini, PostgreSQL, Scikit-Learn) indexing 1,017 technical-standard vectors with deterministic multi-signal reranking, Random Forest applicability scoring, and evidence-backed compliance checks.',
  },
  {
    id: 'manaksetu-ml',
    title: 'ManakSetu: Random Forest Applicability & Reranking Pipeline',
    category: 'project',
    source_url: 'https://project-manak-setu.vercel.app/',
    tags: [
      'manaksetu', 'accuracy', 'f1', 'baseline', 'synthetic', 'random', 'forest', 'scikit-learn', 'sklearn', 'features', '14', '1017',
      'classification', 'grouped', 'validation', 'rerank', 'scoring', 'ml', 'model', 'mlops',
    ],
    content:
      'In ManakSetu, Kartikey developed a Random Forest applicability-classification pipeline using 14 retrieval and text-matching features with grouped validation across requirement-standard pairs, combined with deterministic multi-signal reranking and clause-level evidence tracking over 1,017 indexed BIS standard vectors. The Random Forest scored 83.5% accuracy and 74.0% F1 on held-out synthetic requirement–standard pairs. Always predicting “not applicable” scored 66.7% accuracy. The dataset contained 2,000 pairs across 642 requirements, with each requirement kept in one split.',
    answer:
      'ManakSetu uses 14 features to predict whether a BIS standard applies. The Random Forest scored 83.5% accuracy and 74.0% F1 on held-out synthetic requirement–standard pairs. Always predicting “not applicable” scored 66.7% accuracy. The dataset contained 2,000 pairs across 642 requirements, with each requirement kept in one split.',
  },
  {
    id: 'cybermesh-overview',
    title: 'CyberMesh: Zero-Trust Service-Mesh Proxy',
    category: 'project',
    source_url: 'https://github.com/Kartikey-97/CyberMesh',
    tags: [
      'cybermesh', 'zero-trust', 'zerotrust', 'security', 'mesh', 'proxy', 'jwt', 'dpop',
      'rs256', 'jti', 'replay', 'revocation', 'sse', 'docker', 'fastapi', 'sdk', 'pypi',
      'proof-of-possession', 'lateral', 'sqli',
    ],
    content:
      'CyberMesh (Python, FastAPI, Docker, JWT, DPoP, SSE; live at cyber-mesh.vercel.app, plus cybermesh-sdk on PyPI) is a zero-trust service-mesh proxy implementing RS256 identity verification, DPoP Proof-of-Possession signatures, JTI replay protection, and in-flight service revocation for inter-service traffic, alongside SSE telemetry and auto-learned policies.',
    answer:
      'CyberMesh is a zero-trust FastAPI service-mesh proxy enforcing RS256 identity, DPoP Proof-of-Possession, JTI replay protection, and instant revocation, with 3.68 ms of P99 overhead versus direct calls. Simulations covered token replay, invalid tokens and lateral movement.',
  },
  {
    id: 'cybermesh-benchmarks',
    title: 'CyberMesh: Latency Benchmarks & Attack Validation',
    category: 'project',
    source_url: 'https://cyber-mesh.vercel.app/',
    tags: [
      'cybermesh', 'latency', 'p99', '3.68', 'overhead', 'benchmark', '200',
      'attack', 'attacks', 'forged', 'sql-injection', 'reconnaissance', 'lateral-movement',
      'security', 'validation', 'performance',
    ],
    content:
      'Across 200 requests per path, CyberMesh added 3.68 ms at P99 compared with direct calls. In simulations, it blocked token replay, invalid tokens, lateral movement and rate-limit abuse. It flagged SQL injection and endpoint scans.',
    answer:
      'Across 200 requests per path, CyberMesh added 3.68 ms at P99 compared with direct calls. In simulations, it blocked token replay, invalid tokens, lateral movement and rate-limit abuse. It flagged SQL injection and endpoint scans.',
  },
  {
    id: 'projects-summary',
    title: 'Flagship Projects Overview',
    category: 'project',
    source_url: 'https://github.com/Kartikey-97',
    tags: [
      'project', 'projects', 'built', 'builds', 'portfolio', 'repos', 'repositories', 'github',
      'flagship', 'showcase', 'summary', 'work',
    ],
    content:
      'Kartikey’s Python builds span all three flagship projects plus his internship: (1) PhaseSight (Python/OpenCV/SciPy/FastAPI non-contact optical vibration analyzer, 168 FPS @ 1080p CPU, 309/309 pytest); (2) ManakSetu (FastAPI/Qdrant/Gemini/Scikit-Learn BIS compliance platform over 1,017 standards and a 14-feature Random Forest); (3) CyberMesh (async FastAPI zero-trust RS256/DPoP service-mesh proxy, +3.68 ms P99 overhead, published cybermesh-sdk on PyPI); and (4) at Technoledge India, a deterministic PyMuPDF/pdfplumber + FSM + spaCy NER resume parser migrated to a production Django backend.',
    answer:
      'In Python, Kartikey built PhaseSight (OpenCV/SciPy/FastAPI optical vibration analyzer), ManakSetu (FastAPI/Qdrant/Gemini/Scikit-Learn BIS compliance RAG), CyberMesh (async FastAPI RS256/DPoP zero-trust proxy + PyPI SDK), and Technoledge’s Django/spaCy deterministic resume parser.',
  },
  {
    id: 'stack-languages-backend',
    title: 'Technical Skills: Languages & Backend',
    category: 'stack',
    source_url: '/resume.pdf',
    tags: [
      'stack', 'skills', 'tech', 'tools', 'languages', 'language', 'python', 'c++', 'cpp',
      'java', 'javascript', 'typescript', 'sql', 'backend', 'fastapi', 'django', 'rest',
      'api', 'apis', 'websockets', 'async', 'nextjs', 'react', 'threejs', 'glsl',
    ],
    content:
      'Languages: Python, C++, Java, JavaScript (plus TypeScript and SQL). Backend: FastAPI, Django, REST APIs, WebSockets, and Async Programming. He also builds interactive Next.js/React and Three.js/GLSL frontends.',
    answer:
      'His core stack spans Python, C++, Java, JavaScript/TypeScript, and SQL, paired with FastAPI, Django, REST APIs, WebSockets, Async Python, PostgreSQL, Qdrant, Redis, Docker, and Gemini/Vertex AI.',
  },
  {
    id: 'stack-ai-ml',
    title: 'Technical Skills: AI, ML & Vector Search',
    category: 'stack',
    source_url: '/resume.pdf',
    tags: [
      'ai', 'ml', 'machine', 'learning', 'nlp', 'rag', 'llm', 'llms', 'embeddings',
      'vector', 'search', 'scikit-learn', 'sklearn', 'spacy', 'gemini', 'vertex', 'pytorch',
      'transformers', 'opencv', 'scipy', 'numpy', 'pandas', 'qdrant', 'faiss', 'pgvector',
    ],
    content:
      'AI/ML stack: Machine Learning, NLP, RAG, LLMs, Embeddings, Vector Search (Qdrant, pgvector), Scikit-Learn, spaCy NER, Gemini API, Vertex AI, PyTorch, OpenCV, and SciPy.',
    answer:
      'In AI/ML he works with Machine Learning, NLP, RAG, LLMs, Embeddings, Vector Search (Qdrant and pgvector), Scikit-Learn, spaCy, Gemini, Vertex AI, and PyTorch.',
  },
  {
    id: 'stack-security-infra',
    title: 'Technical Skills: Security, Data & Infrastructure',
    category: 'stack',
    source_url: '/resume.pdf',
    tags: [
      'security', 'jwt', 'dpop', 'proof-of-possession', 'threat', 'detection', 'wireshark',
      'database', 'databases', 'data', 'infra', 'infrastructure', 'postgresql', 'postgres',
      'mongodb', 'mongo', 'redis', 'sqlite', 'docker', 'compose', 'git', 'gcp', 'cloud', 'run', 'linux',
    ],
    content:
      'Security: JWT Authentication, Proof-of-Possession (DPoP), Threat Detection, Wireshark. Data & Infrastructure: PostgreSQL, MongoDB, Redis, SQLite, Docker, Docker Compose, Git, and Google Cloud Run.',
    answer:
      'On security and infrastructure he uses JWT/DPoP, Threat Detection, Wireshark, PostgreSQL, MongoDB, Redis, Docker & Compose, Git, and Google Cloud Run.',
  },
  {
    id: 'achievements',
    title: 'Achievements & Competitive Programming',
    category: 'achievements',
    source_url: '/resume.pdf',
    tags: [
      'achievements', 'achievement', 'awards', 'award', 'hackathon', 'hackathons', 'winner',
      'won', 'first', 'smart', 'abes', 'innovahack', 'top', '25', 'codechef', 'rating', '1615',
      'competitive', 'programming', 'dsa', 'leetcode', 'ranker', 'white-box',
    ],
    content:
      'Achievements: (1) Winner (1st place), Smart ABES Hackathon 2026 for building a heuristic white-box resume ranker; (2) Top 25, InnovaHack Chapter 1 national-level hackathon; (3) CodeChef Highest Rating: 1615.',
    answer:
      'He won 1st place at Smart ABES Hackathon 2026 (white-box heuristic resume ranker), placed Top 25 at the national InnovaHack Chapter 1, and reached a 1615 peak rating on CodeChef.',
  },
  {
    id: 'certifications',
    title: 'Certifications',
    category: 'certifications',
    source_url: '/resume.pdf',
    tags: [
      'certifications', 'certification', 'certs', 'cert', 'certificate', 'certificates',
      'oracle', 'foundations', 'associate', 'blockchain', 'cyfrin', 'updraft',
    ],
    content:
      'Certifications: Oracle Certified Foundations Associate, and Blockchain Basics (Cyfrin Updraft).',
    answer:
      'Kartikey holds the Oracle Certified Foundations Associate certification and Blockchain Basics from Cyfrin Updraft.',
  },
  {
    id: 'profile-philosophy',
    title: 'Engineering Philosophy & Background',
    category: 'profile',
    source_url: 'https://github.com/Kartikey-97',
    tags: [
      'about', 'kartikey', 'who', 'bio', 'background', 'philosophy', 'approach', 'style',
      'strengths', 'why', 'hire', 'p99', 'deterministic', 'inspectable', 'local-first',
    ],
    content:
      'Kartikey Gupta is a CSE undergraduate at ABES Engineering College (8.05 CGPA) and former Technoledge SWE Intern specializing in backend architecture, grounded AI/RAG systems, and zero-trust security. He prefers inspectable deterministic mechanics over black boxes, measuring p99 tail latency instead of averages and enforcing strict schemas and memory budgets.',
    answer:
      'Kartikey is a CSE undergrad (8.05 CGPA, ex-Technoledge SWE Intern) focused on deterministic backend architecture, grounded RAG, and zero-trust security, measuring p99 latency and clean mechanics over black boxes.',
  },
  {
    id: 'contact-availability',
    title: 'Contact, Links & Availability',
    category: 'contact',
    source_url: '/resume.pdf',
    tags: [
      'contact', 'email', 'mail', 'reach', 'github', 'linkedin', 'leetcode', 'resume', 'cv',
      'pdf', 'hire', 'hiring', 'available', 'availability', 'open', 'role', 'roles', 'internships',
    ],
    content:
      'Kartikey Gupta is open for Backend and AI Systems internships. Email: kartikey_gupta@icloud.com · GitHub: github.com/Kartikey-97 · LinkedIn: linkedin.com/in/kartikey-gupta- · Resume PDF available directly on this portfolio at /resume.pdf.',
    answer:
      'Reach Kartikey at kartikey_gupta@icloud.com, github.com/Kartikey-97, or linkedin.com/in/kartikey-gupta- (full PDF resume linked on the left). He is open for Backend and AI Systems internships.',
  },
];
