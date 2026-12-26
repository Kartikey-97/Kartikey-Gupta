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
          'Daily algorithmic problem-solving (DP, graphs, sliding window, stacks) and performance-critical data structures.',
      },
      {
        id: 'typescript',
        name: 'TypeScript',
        code: 'LANG · 03',
        proof:
          'Type-safe frontend engineering for local-first utilities, radial UI state machines, and interactive web apps.',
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
        name: 'LLM Serving',
        code: 'ML · 02',
        proof:
          'Hybrid retrieval, cross-encoder re-ranking, clause provenance, and low-latency LLM pipelines built in ManakSetu.',
      },
      {
        id: 'transformers',
        name: 'Transformers',
        code: 'ML · 03',
        proof:
          'Attention mechanics, local quantization workflows, and structured model evaluation benchmarks.',
      },
      {
        id: 'data-stack',
        name: 'Pandas / NumPy',
        code: 'ML · 04',
        proof:
          'Multi-year Kaggle dataset pipelines, vectorized tensor preprocessing, and exploratory diagnostic plots.',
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
          'ACID-compliant data modeling, concurrency control, and transactional reliability for backend services.',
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
