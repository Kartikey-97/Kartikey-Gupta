import { KNOWLEDGE_CHUNKS, type KnowledgeChunk } from '@/content/mirror-knowledge';

/**
 * Production Hybrid Retrieval Engine (Shared by Server & Client Fallback):
 *  - Query normalization + recruiter synonym/acronym expansion
 *  - IDF-weighted BM25 sparse scoring with title/tag/phrase boosts
 *  - Reciprocal Rank Fusion (RRF, k = 60) for combining Neon pgvector dense hits + BM25 sparse hits
 *  - Dual-intent composition for compound recruiter questions when running offline/zero-key
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'to', 'of', 'in', 'on',
  'at', 'for', 'from', 'by', 'with', 'about', 'as', 'into', 'like', 'through', 'after', 'over',
  'between', 'out', 'against', 'during', 'without', 'before', 'under', 'around', 'among',
  'and', 'or', 'but', 'if', 'then', 'so', 'than', 'too', 'very', 'can', 'will', 'just', 'should',
  'now', 'do', 'does', 'did', 'has', 'have', 'had', 'what', 'which', 'who', 'whom', 'whose',
  'where', 'when', 'how', 'tell', 'me', 'us', 'you', 'your', 'his', 'he', 'him', 'their', 'this',
  'that', 'these', 'those', 'some', 'any', 'all', 'more', 'most', 'please', 'could', 'would',
]);

const SYNONYM_EXPANSIONS: Record<string, string[]> = {
  gpa: ['cgpa', 'education', 'abes', 'grades'],
  cgpa: ['gpa', 'education', 'abes'],
  marks: ['cgpa', 'education'],
  grade: ['cgpa', 'education'],
  grades: ['cgpa', 'education'],
  college: ['education', 'abes', 'aktu', 'cse'],
  university: ['education', 'abes', 'aktu'],
  school: ['education', 'abes'],
  degree: ['education', 'btech', 'cse', 'abes'],
  intern: ['internship', 'experience', 'technoledge'],
  internship: ['experience', 'technoledge', 'django', 'contact'],
  internships: ['experience', 'technoledge', 'availability', 'contact'],
  job: ['experience', 'internship', 'technoledge'],
  company: ['experience', 'technoledge'],
  companies: ['experience', 'technoledge'],
  worked: ['experience', 'technoledge'],
  resume: ['cv', 'pdf', 'contact', 'technoledge', 'parser'],
  cv: ['resume', 'pdf', 'contact'],
  award: ['achievements', 'winner', 'hackathon'],
  awards: ['achievements', 'winner', 'hackathon'],
  prize: ['achievements', 'winner', 'hackathon'],
  win: ['achievements', 'winner', 'hackathon'],
  won: ['achievements', 'winner', 'hackathon'],
  cp: ['codechef', 'rating', 'dsa', 'achievements'],
  cert: ['certifications', 'oracle', 'blockchain'],
  certs: ['certifications', 'oracle', 'blockchain'],
  certificate: ['certifications', 'oracle', 'blockchain'],
  certificates: ['certifications', 'oracle', 'blockchain'],
  perf: ['latency', 'p99', 'fps', 'benchmark', 'rmse'],
  speed: ['latency', 'p99', 'fps', 'benchmark'],
  fast: ['latency', 'p99', 'fps', 'benchmark'],
  metrics: ['benchmark', 'p99', 'fps', 'rmse', '1017'],
  numbers: ['benchmark', 'p99', 'fps', 'rmse', '1017', '8.05'],
  auth: ['jwt', 'dpop', 'rs256', 'security', 'cybermesh'],
  cybersecurity: ['security', 'cybermesh', 'jwt', 'dpop', 'wireshark'],
  infra: ['infrastructure', 'docker', 'cloud', 'postgresql', 'redis', 'mongodb'],
  devops: ['docker', 'compose', 'cloud', 'git', 'infrastructure'],
  cloud: ['gcp', 'run', 'qdrant', 'docker', 'infrastructure'],
  db: ['postgresql', 'mongodb', 'redis', 'sqlite', 'database'],
  databases: ['postgresql', 'mongodb', 'redis', 'sqlite', 'qdrant'],
  ai: ['ml', 'rag', 'llm', 'gemini', 'spacy', 'scikit-learn', 'manaksetu'],
  ml: ['ai', 'machine', 'learning', 'scikit-learn', 'random', 'forest', 'pytorch'],
  nlp: ['spacy', 'ner', 'rag', 'llm', 'technoledge', 'manaksetu'],
  rag: ['manaksetu', 'qdrant', 'embeddings', 'gemini', 'reranking'],
  llm: ['rag', 'gemini', 'vertex', 'ai', 'manaksetu'],
  python: ['fastapi', 'django', 'phasesight', 'manaksetu', 'cybermesh', 'projects'],
  built: ['projects', 'phasesight', 'manaksetu', 'cybermesh', 'technoledge'],
  build: ['projects', 'phasesight', 'manaksetu', 'cybermesh', 'technoledge'],
  made: ['projects', 'phasesight', 'manaksetu', 'cybermesh'],
  backend: ['fastapi', 'django', 'rest', 'websockets', 'async', 'cybermesh', 'manaksetu'],
  contact: ['email', 'github', 'linkedin', 'hire', 'availability'],
  hire: ['contact', 'availability', 'email', 'internship'],
  email: ['contact', 'mail'],
};

const PHRASE_BOOSTS: Array<{ re: RegExp; chunkId: string; bonus: number }> = [
  { re: /\btechnoledge\b/i, chunkId: 'experience-technoledge', bonus: 8 },
  { re: /\b(work\s+experience|past\s+experience|prior\s+experience|internship\s+experience)\b/i, chunkId: 'experience-technoledge', bonus: 6 },
  { re: /\b(spatial[- ]shielding|finite[- ]state|pdfplumber|pymupdf|spacy\s+ner)\b/i, chunkId: 'experience-technoledge', bonus: 7 },
  { re: /\b(abes|aktu|8\.05|cgpa|gpa|graduat)/i, chunkId: 'education-abes', bonus: 7 },
  { re: /\bphasesight\b/i, chunkId: 'phasesight-overview', bonus: 6 },
  { re: /\b(phase\s+correlation|fourier|anchor\s+roi|rtsp|vibration)\b/i, chunkId: 'phasesight-overview', bonus: 6 },
  { re: /\b(168\s*fps|rmse|309\/309|camelot|accelerometer)\b/i, chunkId: 'phasesight-metrics', bonus: 7 },
  { re: /\bmanak\s*setu\b/i, chunkId: 'manaksetu-overview', bonus: 6 },
  { re: /\b(qdrant|1,?017|bis\s+compliance|procurement\s+intelligence|sih)\b/i, chunkId: 'manaksetu-overview', bonus: 6 },
  { re: /\b(random\s+forest|14\s+retrieval|grouped\s+validation|applicability)\b/i, chunkId: 'manaksetu-ml', bonus: 7 },
  { re: /\bcyber\s*mesh\b/i, chunkId: 'cybermesh-overview', bonus: 6 },
  { re: /\b(rs256|dpop|proof[- ]of[- ]possession|jti|service[- ]mesh|revocation)\b/i, chunkId: 'cybermesh-overview', bonus: 6 },
  { re: /\b(4\.90|3\.68|7\/7|simulated\s+attack|p99\s+latency|p99\s+overhead)\b/i, chunkId: 'cybermesh-benchmarks', bonus: 8 },
  { re: /\b(smart\s+abes|innovahack|codechef|1615|white[- ]box\s+resume|hackathon)\b/i, chunkId: 'achievements', bonus: 8 },
  { re: /\b(oracle\s+certified|cyfrin|updraft|blockchain\s+basics|certif)/i, chunkId: 'certifications', bonus: 8 },
  { re: /\b(google\s+cloud\s+run|wireshark|mongodb|redis|docker\s+compose)\b/i, chunkId: 'stack-security-infra', bonus: 6 },
  { re: /\b(vertex\s+ai|scikit[- ]learn|vector\s+search|embeddings)\b/i, chunkId: 'stack-ai-ml', bonus: 5 },
  { re: /\b(what\s+(did|has)\s+he\s+(built|build|made|create)|built\s+in\s+python|python\s+projects?)\b/i, chunkId: 'projects-summary', bonus: 7 },
  { re: /\b(how\s+to\s+reach|contact\s+info|get\s+in\s+touch|email\s+address|open\s+for)\b/i, chunkId: 'contact-availability', bonus: 6 },
];

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.#/\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((t) => t.length > 0 && !STOP_WORDS.has(t));
}

interface IndexedDoc {
  chunk: KnowledgeChunk;
  tf: Map<string, number>;
  tagSet: Set<string>;
  titleSet: Set<string>;
  length: number;
}

const INDEXED_DOCS: IndexedDoc[] = KNOWLEDGE_CHUNKS.map((chunk) => {
  const titleToks = tokenize(chunk.title);
  const tagToks = chunk.tags.flatMap((t) => tokenize(t));
  const bodyToks = tokenize(`${chunk.content} ${chunk.answer}`);
  const tf = new Map<string, number>();

  // Weight title & tags higher than raw body mentions for sharp field-aware BM25
  for (const tok of bodyToks) tf.set(tok, (tf.get(tok) || 0) + 1);
  for (const tok of titleToks) tf.set(tok, (tf.get(tok) || 0) + 2.4);
  for (const tok of tagToks) tf.set(tok, (tf.get(tok) || 0) + 2.8);

  return {
    chunk,
    tf,
    tagSet: new Set(tagToks),
    titleSet: new Set(titleToks),
    length: bodyToks.length + titleToks.length,
  };
});

const AVG_DOC_LEN =
  INDEXED_DOCS.reduce((sum, d) => sum + d.length, 0) / Math.max(1, INDEXED_DOCS.length);

const DOC_FREQ = new Map<string, number>();
for (const doc of INDEXED_DOCS) {
  for (const term of doc.tf.keys()) {
    DOC_FREQ.set(term, (DOC_FREQ.get(term) || 0) + 1);
  }
}

function idf(term: string): number {
  const n = INDEXED_DOCS.length;
  const df = DOC_FREQ.get(term) || 0;
  return Math.log((n - df + 0.5) / (df + 0.5) + 1);
}

export interface ScoredChunk {
  chunk: KnowledgeChunk;
  score: number;
}

/**
 * IDF-weighted BM25 + synonym expansion + phrase-boost sparse retrieval
 */
export function retrieveSparseChunks(rawQuestion: string, topK = 8): ScoredChunk[] {
  const q = rawQuestion.trim();
  if (!q) return [];

  const baseTokens = tokenize(q);
  const expanded = new Map<string, number>(); // term -> weight (1.0 direct, 0.45 synonym)
  for (const tok of baseTokens) {
    expanded.set(tok, 1.0);
    const syns = SYNONYM_EXPANSIONS[tok];
    if (syns) {
      for (const s of syns) {
        if (!expanded.has(s)) expanded.set(s, 0.45);
      }
    }
  }

  const k1 = 1.4;
  const b = 0.65;
  const results: ScoredChunk[] = [];

  for (const doc of INDEXED_DOCS) {
    let score = 0;

    for (const [term, qWeight] of expanded.entries()) {
      const freq = doc.tf.get(term) || 0;
      if (freq > 0) {
        const termIdf = idf(term);
        const bm25 = (freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (doc.length / AVG_DOC_LEN)));
        score += termIdf * bm25 * qWeight;
      } else if (term.length >= 4) {
        // Gentle prefix match for stems/plurals (e.g. "interned" -> "intern", "hackathons" -> "hackathon")
        for (const tag of doc.tagSet) {
          if (tag.startsWith(term.slice(0, 4)) && (tag.includes(term) || term.includes(tag))) {
            score += idf(tag) * 0.55 * qWeight;
            break;
          }
        }
      }
    }

    for (const pb of PHRASE_BOOSTS) {
      if (pb.chunkId === doc.chunk.id && pb.re.test(q)) {
        score += pb.bonus;
      }
    }

    if (score > 0) {
      results.push({ chunk: doc.chunk, score });
    }
  }

  results.sort((a, bDoc) => bDoc.score - a.score);
  return results.slice(0, topK);
}

export interface HybridCandidate {
  id: string;
  title: string;
  category: string;
  content: string;
  source_url: string | null;
  similarity: number;
}

/**
 * Reciprocal Rank Fusion (RRF, k = 60) merging dense pgvector hits + sparse BM25 hits
 */
export function fuseDenseAndSparse(
  denseHits: HybridCandidate[],
  sparseHits: ScoredChunk[],
  topK = 8
): HybridCandidate[] {
  const K = 60;
  const fused = new Map<string, { item: HybridCandidate; rrf: number }>();

  denseHits.forEach((hit, rank) => {
    const score = 1 / (K + rank + 1);
    // Use the current portfolio copy even when the vector index predates a copy edit.
    const current = KNOWLEDGE_CHUNKS.find(chunk => chunk.id === hit.id);
    const item = current ? { ...hit, content: current.content } : hit;
    fused.set(hit.id, { item, rrf: score });
  });

  sparseHits.forEach(({ chunk, score: sparseScore }, rank) => {
    const rrfDelta = (sparseScore >= 2.5 ? 1.15 : 0.85) / (K + rank + 1);
    const existing = fused.get(chunk.id);
    if (existing) {
      existing.rrf += rrfDelta;
    } else {
      fused.set(chunk.id, {
        item: {
          id: chunk.id,
          title: chunk.title,
          category: chunk.category,
          content: chunk.content,
          source_url: chunk.source_url,
          similarity: Math.min(0.95, 0.45 + sparseScore * 0.04),
        },
        rrf: rrfDelta,
      });
    }
  });

  return Array.from(fused.values())
    .sort((a, b) => b.rrf - a.rrf)
    .slice(0, topK)
    .map((entry) => entry.item);
}

/**
 * High-precision deterministic local reply synthesizer (handles single & dual-intent compound questions!)
 */
export function synthesizeLocalReply(rawQuestion: string): string {
  const hits = retrieveSparseChunks(rawQuestion, 4);
  if (hits.length === 0 || hits[0].score < 1.35) {
    return 'My silver reflects Kartikey’s Technoledge internship, education (8.05 CGPA), PhaseSight, ManakSetu, CyberMesh, stack, achievements, and contact info. Ask about any of them.';
  }

  const top = hits[0];
  const second = hits[1];

  // If visitor asked a clear compound question spanning 2 distinct categories (e.g. "internship and CGPA" or "compare ManakSetu and CyberMesh")
  if (
    second &&
    second.score >= 3.2 &&
    second.score >= top.score * 0.58 &&
    (second.chunk.category !== top.chunk.category ||
      (top.chunk.category === 'project' &&
        top.chunk.id.split('-')[0] !== second.chunk.id.split('-')[0] &&
        top.chunk.id !== 'projects-summary' &&
        second.chunk.id !== 'projects-summary'))
  ) {
    const combined = `${top.chunk.answer} ${second.chunk.answer}`;
    if (combined.length <= 360) return combined;
  }

  return top.chunk.answer;
}
