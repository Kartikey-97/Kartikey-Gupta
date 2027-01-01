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
          'I use Python for video analysis in PhaseSight, document retrieval in ManakSetu and request handling in CyberMesh.',
      },
      {
        id: 'cpp',
        name: 'C++',
        code: 'LANG · 02',
        proof:
          'I use C++ for graph algorithms and dynamic programming on CodeChef, where I reached a rating of 1615.',
      },
      {
        id: 'typescript',
        name: 'TypeScript',
        code: 'LANG · 03',
        proof:
          'I built the PhaseSight workstation and the interactive chapters of this portfolio with TypeScript and React.',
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
          'Hands-on neural architectures from first principles: autograd, CNNs, ResNet transfer learning, and custom loops.',
      },
      {
        id: 'llm-serving',
        name: 'LLM & RAG',
        code: 'ML · 02',
        proof:
          'ManakSetu retrieves BIS standards with Gemini embeddings and Qdrant, then ranks the matches for each requirement.',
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
          'I use NumPy and SciPy to turn motion measured in PhaseSight into a spectrum of vibration frequencies.',
      },
    ],
  },
  {
    roman: 'III',
    title: 'SYSTEMS & TOOLS',
    subtitle: 'Architecture & Craft',
    tools: [
      {
        id: 'fastapi',
        name: 'FastAPI / Async',
        code: 'SYS · 01',
        proof:
          'PhaseSight streams measurements over WebSockets. CyberMesh uses FastAPI to check requests and stream policy decisions.',
      },
      {
        id: 'postgres',
        name: 'PostgreSQL',
        code: 'SYS · 02',
        proof:
          'ManakSetu stores its records in PostgreSQL. This portfolio uses pgvector on Neon to search notes for the Mirror.',
      },
      {
        id: 'threejs',
        name: 'Three.js / GLSL',
        code: 'SYS · 03',
        proof:
          'This portfolio uses Three.js for the rooms and GLSL to light the raised ridges, clouds and cloak on the card.',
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
