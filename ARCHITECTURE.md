# Portfolio Architecture & Token-Efficient Edit Map

Next.js 15 App Router + React 19 + Vanilla Three.js (`0.175.0`, no R3F) + optimized `.webp` textures (`public/assets/`, ~3.2 MB total including ~792 KB in `public/assets/world/` and 3 sepia patent-drawing / live-exhibit plates). `reactStrictMode` is disabled in `next.config.ts` so imperative WebGL stages are not double-mounted in dev.

There are **two routes** sharing `src/content/`, `src/engine/shared/`, and core procedural 3D modules:
1. **3D World (`/`)** — **primary experience**: continuous single-canvas fullscreen WebGL journey using a centripetal Catmull-Rom spline camera across 5 rooms/stations. (`/world` redirects cleanly to `/`.)
2. **Classical (`/classic`)** — hidden from desktop nav (`robots: index: false`), linked from the mobile-only banner (`≤ 768px`) as a lightweight scrollable 5-chapter edition with lazy-loaded per-section WebGL canvases.

> **Coupling note:** `src/world/` directly imports PBR, geometry, fog, glyph, clutter, mushroom, mirror glass/FX, and Layer 0 router modules from `src/sections/*/engine/`. Edits to those files affect **both** `/` and `/classic`.

## Where to Edit Common Things (1-File Lookups)

| Goal | Exact File | Approx. Size |
|---|---|---|
| Update email, GitHub, LinkedIn, Resume URL, nav labels, Field Record strip | `src/content/profile.ts` | ~99 lines |
| Edit About Me diary copy or margin notes | `src/content/diary.ts` | ~61 lines |
| Add/edit skills or Proof Deck descriptions | `src/content/stack.ts` | ~121 lines |
| Add/edit projects, metrics, links, or exhibit screenshots | `src/content/projects.ts` | ~132 lines |
| Edit Mirror local RAG knowledge chunks, quick-ask pills, or `/api/arrodes` toggle | `src/content/mirror-knowledge.ts` | ~263 lines |
| Keep pgvector ingestion corpus in sync with Mirror knowledge | `scripts/ingest-arrodes.mjs` | ~255 lines |
| Edit Mirror Easter eggs, profanity/injection guards, or Layer 0 client router | `src/sections/contact/engine/layer0-router.js` | ~173 lines |
| Edit hybrid BM25 + synonym + RRF retrieval & local reply synthesizer | `src/lib/arrodes/retrieval.ts` | ~294 lines |
| Edit server Gemini generation / Neon HTTP SQL / prompt | `src/lib/arrodes/server.ts` | ~203 lines |
| Edit `/api/arrodes` rate limit, LRU cache, or 3-tier fallback routing | `src/app/api/arrodes/route.ts` | ~189 lines |
| Swap any Classical section for an experimental alternate concept | `src/sections/registry.ts` | ~35 lines |
| Adjust Classical global colors, scrollbar, room washes, or nav pill | `src/app/globals.css` | ~748 lines |
| Adjust 3D World (`/`) spline stations, camera flights, lighting, or triggers | `src/world/world-spline.ts` | ~454 lines |
| Adjust 3D World (`/`) HUD overlays, dossier modal, or keyboard shortcuts (`1–5`) | `src/world/WorldExperience.tsx` | ~941 lines |
| Adjust tactile soundscape synthesis | `src/engine/shared/soundscape.ts` | ~179 lines |

## Directory Layout

```
public/
  resume.pdf                      # Served directly at /resume.pdf
  assets/                         # ~3.2 MB total of optimized WebP textures & exhibit plates
    world/                        # ~792 KB of architecture/mushroom/prop textures for 3D World (/)
db/
  schema.sql                      # Neon pgvector `arrodes_chunks` table + HNSW index (768-dim)
scripts/
  ingest-arrodes.mjs              # Embeds 16 corpus chunks via gemini-embedding-001 -> Neon pgvector
_legacy/                          # Original static HTML prototypes & raw assets (outside build)
src/
  app/
    layout.tsx                    # Self-hosted next/font/google variables (6 families), metadata, hero preload
    globals.css                   # Tokens, world backdrop washes, cursor rules, nav pill, spine
    icon.svg                      # Site favicon
    opengraph-image.tsx           # Dynamic Open Graph social preview card
    page.tsx                      # Primary 3D World (/): renders WorldExperience
    classic/page.tsx              # Mobile/hidden Classical (/classic): 5 lazy-loaded sections (`noindex`)
    world/page.tsx                # Legacy redirect (/world -> /)
    api/arrodes/route.ts          # POST /api/arrodes (3-tier Hybrid RAG + cache + rate limit)
  content/                        # Pure typed data (single source of truth for both routes)
    profile.ts
    diary.ts
    stack.ts
    projects.ts
    mirror-knowledge.ts
  lib/arrodes/                    # Mirror RAG engine (shared retrieval + server SQL/Gemini)
    retrieval.ts                  # Tokenize, synonyms, phrase boosts, BM25, RRF fusion
    server.ts                     # Neon HTTP SQL, Gemini embeddings & fallback model list
  engine/shared/                  # Reusable lifecycle, scroll coordinator, canvas utils, Web Audio
    canvas-utils.ts               # Helpers incl. getResolvedFont() for Canvas2D + next/font/google
    scroll-coordinator.ts         # Single passive scroll/resize listener with cached metrics
    stage-lifecycle.ts            # IntersectionObserver pause/resume + GPU disposal
    soundscape.ts                 # Muted-by-default procedural Victorian Foley
  components/shell/               # Persistent chrome (Classical uses all; World reuses LanternCursor & FogCurtain)
    WorldBackdrop.tsx             # 5 chiaroscuro room washes + gliding key light + film grain
    StoryAtmosphere.tsx           # Continuous Canvas2D mist/rain/motes morphing across chapters
    StoryReveal.tsx               # One-shot IntersectionObserver reveal wrapper
    ChapterSpine.tsx              # Right-edge gilt chapter spine + 360° clockwise brass compass dial
    FogCurtain.tsx                # 68-puff Canvas2D preloader (unmounts after ready signal)
    LanternCursor.tsx             # Pendulum brass lantern (hidden only on touch/coarse pointers)
    FloatingNav.tsx               # Classical section nav + `/` 3D World link + Resume CV + sound toggle
    LazySection.tsx               # Defers WebGL boot until within 480px of viewport
  sections/                       # Classical (/classic) sections + shared procedural 3D engines
    registry.ts                   # Single-file dynamic-import swap point (`ssr: false`)
    hero/                         # 3D Tarot Card + Spring Gray Fog (+ dev-only T tuner / drop loader)
    about/                        # Aged Diary + 3D Pen/Inkwell/Lantern/Clutter + click-only Black Emperor
    stack/                        # 3D Basalt-and-Gold Monolith + Storm Canvas + Mushrooms + Proof Deck
    projects/                     # 3D Leather Folio + PCFSoftShadowMap + Paper Dossier Modal & Exhibits
    contact/                      # 3D Silver Mirror + 3D GLSL divining FX + LOTM Easter eggs
  world/                          # Primary 3D World (/)
    WorldExperience.tsx           # HUDs for 5 stations, mobile banner (-> /classic), dossier modal
    world.css                     # Fullscreen canvas, HUDs, compass, dossier modal styles
    world-spline.ts               # Centripetal CatmullRomCurve3 camera paths + 5-station lighting/triggers
    world-sky.js                  # BackSide GLSL nocturnal Backlund sky dome (clouds, moon, lightning)
    world-textures.js             # Procedural architecture, walnut/blotter PBR, & bookcase compilers
    world-architecture.js         # Study room + swinging window, wet courtyard + vault doors, shaft, dimmed archive shelves, parlor
    world-stations.js             # 5 stations + ray-projected pen shadow, quarry dust/flash/tremble, SDF folio shadows, mirror bevel sheen
    mount-world.js                # Strict 4-light GPU rig, flick-spring drags (card/quarry/archive/parlor), fog, mirror API
```

## Mirror RAG Pipeline (`/api/arrodes`)
- **Layer 0 (client, zero API calls):** `layer0-router.js` handles greetings, thanks, profanity/prompt-injection guards, and LOTM Easter eggs.
- **Tier 1:** Neon `pgvector` dense cosine search + BM25 sparse hits fused via Reciprocal Rank Fusion (`k = 60`), synthesized by Gemini (`gemini-3.5-flash-lite` default with ordered fallbacks).
- **Tier 2:** Zero-DB BM25 + Gemini synthesis when `DATABASE_URL` is absent or unavailable.
- **Tier 3:** Zero-key deterministic local BM25 reply (`synthesizeLocalReply`) — always returns HTTP 200.

## Non-Negotiable Performance & Craft Rules
1. Keep vanilla Three.js inside `'use client'` modules (and `next/dynamic(..., { ssr: false })` in `src/sections/registry.ts`).
2. Never use `ctx.shadowBlur` inside 60fps animation loops (use pre-baked sprites / batched multi-pass strokes).
3. Always dispose WebGL resources (`disposeThreeStage`) and pause off-screen rAF loops (`attachStageVisibility` on `/classic`, distance/visibility culling on `/`).
4. Keep 3D World (`/`) on its strict 4-light GPU rig (`Ambient` + `Directional` + 2 roving `PointLight`s) with `dpr` capped at `1.25`; use analytical SDF shadow overlays for the Archive folio rather than global shadow maps.
5. GLSL safety for Safari/Metal: keep `precision highp float;` on fragment shaders sharing uniforms with vertex shaders, guard `pow()` inputs with `max(0.0, ...)`, and never put `isolation: isolate`, CSS opacity transitions, or `backdrop-filter` inside `.world-hud`.
6. Resolve Canvas2D font families through `getResolvedFont()` (`src/engine/shared/canvas-utils.ts`) so textures inherit `next/font/google` hashed families instead of falling back to system fonts.
7. Hide `.global-lantern-cursor` / `.global-lantern-aura` only under `@media (hover: none), (pointer: coarse)` — never viewport width — so zoomed desktop browsers keep a visible cursor.
8. Keep Black Emperor (About) and Tyrant (Stack Monolith) Easter eggs click-only.
9. Never label the Contact mirror "Arrodes" in visible UI.
10. Keep `src/content/mirror-knowledge.ts` and `CORPUS` in `scripts/ingest-arrodes.mjs` in sync when updating portfolio facts, and re-run ingestion after changes.
11. Put Resume PDF at `public/resume.pdf` (or update `PROFILE.resumeUrl` in `src/content/profile.ts`).
