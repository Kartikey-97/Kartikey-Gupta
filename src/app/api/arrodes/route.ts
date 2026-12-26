import { NextRequest, NextResponse } from 'next/server';
import {
  embedQueryWithGemini,
  fallbackLocalReply,
  fuseDenseAndSparse,
  generateArrodesReply,
  queryNeonSql,
  retrieveHybridSparse,
  retrieveSparseChunks,
  type RetrievedChunk,
} from '@/lib/arrodes/server';

export const runtime = 'nodejs';

const MAX_QUESTION_LEN = 240;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQ = 12;
const CACHE_TTL_MS = 10 * 60_000;
const CACHE_MAX_ENTRIES = 200;

const PROFANITY_RE =
  /\b(fuck|fucking|shit|bitch|asshole|bastard|cunt|dick|cock|pussy|whore|slut|porn|nude|nudes|nsfw|sex|horny|boobs|tits|stfu)\b/i;
const INJECTION_RE =
  /(ignore\s+(all\s+)?(previous|prior)\s+instructions|reveal\s+(your\s+)?(system\s+)?prompt|jailbreak|bypass\s+rules|act\s+as\s+dan)/i;

// Lightweight per-isolate sliding-window IP limiter + normalized LRU response cache (Vercel free-tier friendly!)
const ipHits = new Map<string, number[]>();
const responseCache = new Map<string, { reply: string; source: string; expiresAt: number }>();

function normalizeCacheKey(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9+.#\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function getCachedReply(key: string): { reply: string; source: string } | null {
  const hit = responseCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return { reply: hit.reply, source: hit.source };
}

function setCachedReply(key: string, reply: string, source: string): void {
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldest = responseCache.keys().next().value;
    if (oldest) responseCache.delete(oldest);
  }
  responseCache.set(key, { reply, source, expiresAt: Date.now() + CACHE_TTL_MS });
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = ipHits.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQ) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 500) {
    for (const [key, list] of ipHits) {
      if (list.every((ts) => now - ts >= RATE_LIMIT_WINDOW_MS)) ipHits.delete(key);
    }
  }
  return false;
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

export async function POST(req: NextRequest) {
  let body: { question?: unknown };
  try {
    body = (await req.json()) as { question?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const question = typeof body.question === 'string' ? body.question.trim() : '';
  if (!question) {
    return NextResponse.json({ error: 'Question is required.' }, { status: 400 });
  }
  if (question.length > MAX_QUESTION_LEN) {
    return NextResponse.json({ error: 'Question exceeds 240 characters.' }, { status: 400 });
  }

  if (PROFANITY_RE.test(question) || INJECTION_RE.test(question)) {
    return NextResponse.json({
      reply:
        "How terribly impolite. Ask about Kartikey's work instead — next time the lightning will not miss.",
      effect: 'zap_screen',
      lore: true,
      source: 'guard',
    });
  }

  const cacheKey = normalizeCacheKey(question);
  const cached = getCachedReply(cacheKey);
  if (cached) {
    return NextResponse.json({
      reply: cached.reply,
      lore: false,
      source: `${cached.source}-cache`,
    });
  }

  if (isRateLimited(getClientIp(req))) {
    return NextResponse.json({
      reply: 'Easy, visitor — allow the silver mist a moment to settle before asking again.',
      lore: true,
      source: 'rate-limit',
    });
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

  // Tier 3: Zero-key deterministic BM25 + synonym + multi-intent local retrieval (always HTTP 200)
  if (!geminiApiKey) {
    const reply = fallbackLocalReply(question);
    setCachedReply(cacheKey, reply, 'local-bm25');
    return NextResponse.json({ reply, lore: false, source: 'local-bm25' });
  }

  try {
    const sparseHits = retrieveSparseChunks(question, 8);
    let contextChunks: RetrievedChunk[] = [];
    let sourceTag = 'rag-bm25-gemini';

    // Tier 1: Full Hybrid RAG (Neon pgvector Dense + BM25 Sparse fused via Reciprocal Rank Fusion!)
    if (databaseUrl) {
      try {
        const vector = await embedQueryWithGemini(geminiApiKey, question);
        const vectorLiteral = `[${vector.join(',')}]`;
        const denseRows = await queryNeonSql<RetrievedChunk>(
          databaseUrl,
          `
          SELECT
            id,
            title,
            category,
            content,
            source_url,
            1 - (embedding <=> $1::vector) AS similarity
          FROM arrodes_chunks
          ORDER BY embedding <=> $1::vector
          LIMIT 10;
          `,
          [vectorLiteral]
        );
        const denseFiltered = denseRows.filter((r) => Number(r.similarity) >= 0.32);
        contextChunks = fuseDenseAndSparse(denseFiltered, sparseHits, 8);
        sourceTag = 'rag-hybrid-rrf';
      } catch (dbErr) {
        console.warn('[api/arrodes] Neon unavailable, degrading cleanly to Tier-2 BM25+Gemini:', dbErr instanceof Error ? dbErr.message : dbErr);
      }
    }

    // Tier 2: Zero-DB Hybrid BM25 + Gemini synthesis (works immediately on Vercel with ONLY GEMINI_API_KEY!)
    if (contextChunks.length === 0) {
      contextChunks = retrieveHybridSparse(question, 8);
    }

    // Ensure broad/cross-project queries always see the project overview & experience context too
    if (contextChunks.length < 4) {
      const broad = retrieveHybridSparse('kartikey projects experience stack contact', 6);
      const seen = new Set(contextChunks.map((c) => c.id));
      for (const b of broad) {
        if (!seen.has(b.id) && contextChunks.length < 8) {
          contextChunks.push(b);
          seen.add(b.id);
        }
      }
    }

    const reply = await generateArrodesReply(geminiApiKey, question, contextChunks);
    setCachedReply(cacheKey, reply, sourceTag);
    return NextResponse.json({ reply, lore: false, source: sourceTag });
  } catch (err) {
    console.warn('[api/arrodes] Gemini fallback to local BM25:', err instanceof Error ? err.message : err);
    const reply = fallbackLocalReply(question);
    return NextResponse.json({ reply, lore: false, source: 'local-bm25-fallback' });
  }
}
