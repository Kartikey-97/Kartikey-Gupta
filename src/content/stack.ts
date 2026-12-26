export interface StackTool {
  id: string;
  name: string;
  code: string;
  proof: string;
}

export interface StackPillar {
  roman: string;
  title: string;
  subtitle: string;
  tools: StackTool[];
}

export const STACK_PILLARS: StackPillar[] = [
  {
    roman: 'I',
    title: 'LANGUAGES',
    subtitle: 'Core & Systems',
    tools: [
      {
        id: 'python',
        name: 'Python',
        code: 'LANG · 01',
        proof:
          'Primary language powering PhaseSight optical metrology, ManakSetu RAG pipelines, CyberMesh proxy, and async tooling.',
      },
      {
        id: 'cpp',
        name: 'C++',
        code: 'LANG · 02',
        proof:
          'Algorithmic problem-solving (CodeChef 1615, DP, graphs, sliding window) and performance-critical data structures.',
      },
      {
        id: 'typescript',
        name: 'TypeScript',
        code: 'LANG · 03',
        proof:
          'Type-safe frontend engineering powering PhaseSight’s Next.js 16 workstation, ManakSetu, CyberMesh, and this portfolio.',
      },
      {
        id: 'sql',
        name: 'SQL',
        code: 'LANG · 04',
        proof:
          'Relational schema design, BCNF normalization, transaction isolation, indexing, and query optimization.',
      },
    ],
  },
  {
    roman: 'II',
    title: 'AI & DEEP LEARNING',
    subtitle: 'Models & Inference',
    tools: [
      {
        id: 'pytorch',
        name: 'PyTorch',
        code: 'ML · 01',
        proof:
          'Hands-on neural architectures from first principles — autograd, CNNs, ResNet transfer learning, and custom loops.',
      },
      {
        id: 'llm-serving',
        name: 'LLM & RAG',
        code: 'ML · 02',
        proof:
          'Qdrant Cloud + Gemini embeddings, deterministic multi-signal reranking, and schema-constrained structured reasoning in ManakSetu.',
      },
      {
        id: 'transformers',
        name: 'Transformers',
        code: 'ML · 03',
        proof:
          'Attention mechanics, embedding retrieval, NLP entity extraction (spaCy NER), and structured model evaluation.',
      },
      {
        id: 'data-stack',
        name: 'NumPy / SciPy',
        code: 'ML · 04',
        proof:
          'Vectorized spectral analysis (Welch PSD/CSD), Fourier phase correlation, and optical displacement tracking in PhaseSight.',
      },
    ],
  },
  {
    roman: 'III',
    title: 'BACKEND & TOOLING',
    subtitle: 'Architecture & Craft',
    tools: [
      {
        id: 'fastapi',
        name: 'FastAPI / Async',
        code: 'SYS · 01',
        proof:
          'Non-blocking HTTP & SSE streaming APIs engineered for predictable p99 latency under concurrent load.',
      },
      {
        id: 'postgres',
        name: 'PostgreSQL',
        code: 'SYS · 02',
        proof:
          'ACID schema modeling in ManakSetu, Neon pgvector semantic search powering this portfolio’s AI mirror, and query optimization.',
      },
      {
        id: 'threejs',
        name: 'Three.js / GLSL',
        code: 'SYS · 03',
        proof:
          'Real-time PBR shaders, procedural normal-map compilation, and interactive 3D web experiences.',
      },
      {
        id: 'linux-git',
        name: 'Linux / Git / Venv',
        code: 'SYS · 04',
        proof:
          'Lean virtual environments, reproducible CLI workflows, automated benchmarking, and clean version control.',
      },
    ],
  },
];
