/**
 * Phase 3 ingestion script: embeds Kartikey's curated 16-chunk resume & project corpus
 * with gemini-embedding-001 (768-dim) and upserts rows into Neon pgvector.
 *
 * Usage:
 *   node scripts/ingest-arrodes.mjs --dry-run
 *   node --env-file=.env.local scripts/ingest-arrodes.mjs
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

function loadEnvFile(filename) {
  const full = resolve(process.cwd(), filename);
  if (!existsSync(full)) return;
  const raw = readFileSync(full, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const CORPUS = [
  {
    id: 'experience-technoledge',
    title: 'Software Engineering Intern — Technoledge India Pvt. Ltd.',
    category: 'experience',
    source_url: '/resume.pdf',
    content:
      'Kartikey Gupta worked as a Software Engineering Intern at Technoledge India Pvt. Ltd. (Apr 2026 – Jun 2026, India). He architected a deterministic resume parsing engine using PyMuPDF and pdfplumber to extract structured information from complex multi-column resumes without LLM-based parsing, engineered a finite-state machine (FSM) and spatial-shielding layout segmentation integrated with spaCy NER for structured entity extraction, and migrated the parsing pipeline into a production Django backend with strict JSON schemas and serverless deployment optimizations.',
  },
  {
    id: 'education-abes',
    title: 'Education — ABES Engineering College (B.Tech CSE)',
    category: 'education',
    source_url: '/resume.pdf',
    content:
      'Kartikey Gupta is pursuing a B.Tech in Computer Science and Engineering (CSE) at ABES Engineering College (AKTU), expected graduation June 2028, with a CGPA of 8.05/10.',
  },
  {
    id: 'phasesight-overview',
    title: 'PhaseSight — Optical Vibration-Screening Workstation',
    category: 'project',
    source_url: 'https://github.com/Kartikey-97/PhaseSight',
    content:
      'PhaseSight (Python, OpenCV, SciPy, FastAPI, Next.js, SQLite; live at https://phasesight.vercel.app/) is a local, non-contact optical vibration-screening workstation converting webcam, RTSP streams, and high-speed video replay into auditable vibration measurements. It implements sub-pixel displacement tracking using Fourier phase correlation with Target and stationary Anchor ROIs to compensate for camera motion and isolate mechanical vibration, plus measurement-reliability gates (signal quality, frequency bounds, correlation, jitter, anchor contamination) and evidence-backed AI fault hypotheses.',
  },
  {
    id: 'phasesight-metrics',
    title: 'PhaseSight — Benchmarks & Verification',
    category: 'project',
    source_url: 'https://phasesight.vercel.app/',
    content:
      'PhaseSight runs CPU-first up to 168 FPS (8 sensors) in a 225.9 MiB Docker container, achieves 0.00083–0.00101 px synthetic RMSE, matches 200 Hz PCB accelerometers at 0.9865–0.9948 MAC on PoliTo CAMELOT footage, and passes 309/309 automated pytest checks.',
  },
  {
    id: 'manaksetu-overview',
    title: 'ManakSetu — BIS Procurement Compliance Intelligence',
    category: 'project',
    source_url: 'https://github.com/Kartikey-97/ManakSetu',
    content:
      'ManakSetu (FastAPI, PostgreSQL, Qdrant, Gemini, Scikit-Learn; built for SIH PS 26108, live at https://project-manak-setu.vercel.app/) is a procurement intelligence platform built using Qdrant Cloud and Gemini embeddings, indexing 1,017 technical-standard vectors and reranking results with deterministic multi-signal scoring, compliance-gap and standard-currentness checks with evidence tracking, and Gemini query understanding with schema-constrained structured reasoning.',
  },
  {
    id: 'manaksetu-ml',
    title: 'ManakSetu — Random Forest Applicability & Reranking Pipeline',
    category: 'project',
    source_url: 'https://project-manak-setu.vercel.app/',
    content:
      'In ManakSetu, Kartikey developed an applicability-classification pipeline using Random Forest with 14 retrieval and text-matching features including grouped validation across requirement-standard pairs, paired with deterministic multi-signal reranking over 1,017 indexed BIS standard vectors keeping hallucinations under 1%.',
  },
  {
    id: 'cybermesh-overview',
    title: 'CyberMesh — Zero-Trust Service-Mesh Proxy',
    category: 'project',
    source_url: 'https://github.com/Kartikey-97/CyberMesh',
    content:
      'CyberMesh (Python, FastAPI, Docker, JWT, DPoP, SSE; live at https://cyber-mesh.vercel.app/, plus cybermesh-sdk on PyPI) is a zero-trust service-mesh proxy with RS256 identity verification, Proof-of-Possession (DPoP) signatures, JTI replay protection, in-flight service revocation, SSE telemetry, and auto-learned policies.',
  },
  {
    id: 'cybermesh-benchmarks',
    title: 'CyberMesh — Latency Benchmarks & Attack Validation',
    category: 'project',
    source_url: 'https://cyber-mesh.vercel.app/',
    content:
      'CyberMesh measured 4.90 ms P99 latency on the DPoP verification path across 200 requests, adding only 3.68 ms P99 overhead versus direct service calls, and validated 7/7 simulated attack scenarios — blocking token replay, forged tokens, SQL-injection payloads, reconnaissance, and lateral-movement attempts.',
  },
  {
    id: 'projects-summary',
    title: 'Flagship Projects Overview',
    category: 'project',
    source_url: 'https://github.com/Kartikey-97',
    content:
      'Kartikey’s flagship shipped builds are PhaseSight (non-contact optical vibration workstation, 168 FPS CPU), ManakSetu (BIS procurement compliance intelligence with 1,017 Qdrant vectors & Random Forest 14-feature classifier), and CyberMesh (zero-trust RS256/DPoP service-mesh proxy at 4.90 ms P99 blocking 7/7 attacks) — all deployed live on Vercel.',
  },
  {
    id: 'stack-languages-backend',
    title: 'Technical Skills — Languages & Backend',
    category: 'stack',
    source_url: '/resume.pdf',
    content:
      'Languages: Python, C++, Java, JavaScript (plus TypeScript and SQL). Backend: FastAPI, Django, REST APIs, WebSockets, Async Programming, plus Next.js/React and Three.js/GLSL frontends.',
  },
  {
    id: 'stack-ai-ml',
    title: 'Technical Skills — AI, ML & Vector Search',
    category: 'stack',
    source_url: '/resume.pdf',
    content:
      'AI/ML: Machine Learning, NLP, RAG, LLMs, Embeddings, Vector Search (Qdrant, FAISS, pgvector), Scikit-Learn, spaCy, Gemini, Vertex AI, PyTorch, OpenCV, and SciPy.',
  },
  {
    id: 'stack-security-infra',
    title: 'Technical Skills — Security, Data & Infrastructure',
    category: 'stack',
    source_url: '/resume.pdf',
    content:
      'Security: JWT Authentication, Proof-of-Possession (DPoP), Threat Detection, Wireshark. Data & Infrastructure: PostgreSQL, MongoDB, Redis, SQLite, Docker, Docker Compose, Git, and Google Cloud Run.',
  },
  {
    id: 'achievements',
    title: 'Achievements & Competitive Programming',
    category: 'achievements',
    source_url: '/resume.pdf',
    content:
      'Achievements: Winner (1st place) — Smart ABES Hackathon 2026 (built a heuristic white-box resume ranker); Top 25 — InnovaHack Chapter 1 national-level hackathon; CodeChef Highest Rating: 1615.',
  },
  {
    id: 'certifications',
    title: 'Certifications',
    category: 'certifications',
    source_url: '/resume.pdf',
    content:
      'Certifications: Oracle Certified Foundations Associate, and Blockchain Basics — Cyfrin Updraft.',
  },
  {
    id: 'profile-philosophy',
    title: 'Engineering Philosophy & Background',
    category: 'profile',
    source_url: 'https://github.com/Kartikey-97',
    content:
      'Kartikey Gupta is a CSE undergraduate at ABES Engineering College (8.05 CGPA) and former Technoledge Software Engineering Intern specializing in deterministic backend architecture, grounded RAG systems, and zero-trust security — measuring p99 tail latency and explicit schemas over black boxes.',
  },
  {
    id: 'contact-availability',
    title: 'Contact, Links & Availability',
    category: 'contact',
    source_url: '/resume.pdf',
    content:
      'Kartikey Gupta is open for Backend and AI Systems internships. Email: kartikey_gupta@icloud.com · GitHub: github.com/Kartikey-97 · LinkedIn: linkedin.com/in/kartikey-gupta- · PDF resume hosted at /resume.pdf.',
  },
];

const EMBED_DIM = 768;
const DRY_RUN = process.argv.includes('--dry-run');

async function embedDocument(apiKey, model, title, content) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      model: `models/${model}`,
      content: { parts: [{ text: `${title}\n\n${content}` }] },
      taskType: 'RETRIEVAL_DOCUMENT',
      outputDimensionality: EMBED_DIM,
    }),
  });
  if (!res.ok) {
    throw new Error(`embedContent failed for ${title}: HTTP ${res.status} ${await res.text()}`);
  }
  const json = await res.json();
  const values = json?.embedding?.values;
  if (!Array.isArray(values) || values.length !== EMBED_DIM) {
    throw new Error(`Unexpected embedding length for ${title}: ${values?.length}`);
  }
  return values;
}

async function upsertRow(databaseUrl, row, vector) {
  const host = new URL(databaseUrl).hostname;
  const endpoint = `https://${host}/sql`;
  const vectorLiteral = `[${vector.join(',')}]`;
  const query = `
    INSERT INTO arrodes_chunks (id, title, category, content, source_url, embedding, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6::vector, NOW())
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      category = EXCLUDED.category,
      content = EXCLUDED.content,
      source_url = EXCLUDED.source_url,
      embedding = EXCLUDED.embedding,
      updated_at = NOW();
  `;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Neon-Connection-String': databaseUrl,
      'Neon-Array-Mode': 'false',
      'Neon-Raw-Text-Output': 'false',
    },
    body: JSON.stringify({
      query,
      params: [row.id, row.title, row.category, row.content, row.source_url, vectorLiteral],
    }),
  });
  if (!res.ok) {
    throw new Error(`Neon upsert failed for ${row.id}: HTTP ${res.status} ${await res.text()}`);
  }
}

async function main() {
  loadEnvFile('.env.local');
  loadEnvFile('.env');

  if (DRY_RUN) {
    console.log(`[dry-run] Validated ${CORPUS.length} resume-grounded portfolio chunks (${EMBED_DIM}-dim target):`);
    for (const c of CORPUS) console.log(`  - ${c.id} (${c.category}): ${c.content.length} chars`);
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  const apiKey = process.env.GEMINI_API_KEY;
  const embedModel = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';

  if (!databaseUrl || !apiKey) {
    console.error('Missing DATABASE_URL or GEMINI_API_KEY. Set them in .env.local or pass --dry-run.');
    process.exit(1);
  }

  console.log(`Ingesting ${CORPUS.length} chunks into Neon pgvector using ${embedModel} (${EMBED_DIM}d)...`);
  for (const chunk of CORPUS) {
    const vector = await embedDocument(apiKey, embedModel, chunk.title, chunk.content);
    await upsertRow(databaseUrl, chunk, vector);
    console.log(`  ✓ Upserted ${chunk.id}`);
  }
  console.log('Done. Mirror RAG index is ready.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
