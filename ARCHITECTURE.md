# Portfolio Architecture & Token-Efficient Edit Map

Next.js App Router + Vanilla Three.js (no R3F) + optimized `.webp` textures (`public/assets/`, ~3.8 MB total including 3 bespoke sepia patent-drawing exhibit plates).

## Where to Edit Common Things (1-File Lookups)

| Goal | Exact File | Approx. Size |
|---|---|---|
| Update email, GitHub, LinkedIn, Resume URL, nav labels | `src/content/profile.ts` | ~65 lines |
| Edit About Me diary copy or margin notes | `src/content/diary.ts` | ~65 lines |
| Add/edit skills or Proof Deck descriptions | `src/content/stack.ts` | ~110 lines |
| Add/edit projects, metrics, links, or exhibit screenshots | `src/content/projects.ts` | ~105 lines |
| Edit Mirror local RAG answers, quick-ask pills, or flip `/api/arrodes` | `src/content/mirror-knowledge.ts` | ~60 lines |
| Edit Mirror Easter eggs / profanity / Layer 0 client router | `src/sections/contact/engine/layer0-router.js` | ~135 lines |
| Swap any section for an experimental alternate concept | `src/sections/registry.ts` | ~35 lines |
| Adjust global colors, scrollbar, section transitions, or nav pill | `src/app/globals.css` | ~360 lines |
| Adjust tactile soundscape synthesis | `src/engine/shared/soundscape.ts` | ~185 lines |

## Directory Layout

```
public/assets/                    # 11 optimized WebP textures (<=2048px, ~3.9 MB total incl. walnut desk & 3 patent plates)
src/
  app/
    layout.tsx                    # Google Fonts stylesheet links + metadata
    globals.css                   # Tokens, world backdrop washes, chapter transitions, nav pill
    page.tsx                      # Composes world shell + 5 sections + volumetric transitions
  content/                        # Pure typed data (edit these first!)
    profile.ts
    diary.ts
    stack.ts
    projects.ts
    mirror-knowledge.ts
  engine/shared/                  # Reusable lifecycle, scroll coordinator, canvas utils, Web Audio
    canvas-utils.ts
    scroll-coordinator.ts         # Single passive scroll/resize listener with cached metrics
    stage-lifecycle.ts            # IntersectionObserver pause/resume + GPU disposal
    soundscape.ts                 # Muted-by-default procedural Victorian Foley
  components/shell/               # Persistent global chrome
    WorldBackdrop.tsx             # 5 chiaroscuro room washes + rotating observatory arc + static grain
    ChapterTransition.tsx         # Clockwise rotating compass mist veils between distinct rooms
    ChapterSpine.tsx              # Right-edge gilt chapter spine + 360° clockwise brass compass dial
    FogCurtain.tsx                # 68-puff Canvas2D preloader (unmounts after Hero ready)
    LanternCursor.tsx             # Pendulum brass lantern + idle-sleeping rAF
    FloatingNav.tsx               # Section nav + Resume CV shortcut + sound toggle
    LazySection.tsx               # Defers WebGL boot until within 480px of viewport
  sections/
    registry.ts                   # Single-file swap point for experimenting with new sections
    hero/                         # 3D Tarot Card + Spring Gray Fog (+ dev-only T tuner)
    about/                        # Aged Diary + 3D Pen/Lantern + Click-only Black Emperor
    stack/                        # Live 3D switcher: 3D Monolith | 3D Grimoire | 3D Cabinet
    projects/                     # Retina-Sharp 3D Leather Folio + Sepia Patent Plates & Dossier Modal
    contact/                      # 3D Silver Mirror + Amon/Adam/Evernight/Klein/Nausea
```

## Non-Negotiable Performance & Craft Rules
1. Keep vanilla Three.js inside `'use client'` modules loaded via `next/dynamic(..., { ssr: false })`.
2. Never use `ctx.shadowBlur` inside 60fps animation loops (use batched multi-pass strokes).
3. Always dispose WebGL resources (`disposeThreeStage`) and pause off-screen rAF loops (`attachStageVisibility`).
4. Keep Black Emperor (About), Tyrant (Stack Monolith), and Eclipse Alignment (Stack Orrery core) Easter eggs strictly click-only.
5. Never label the Contact mirror "Arrodes" in visible UI.
6. Put Resume PDF at `public/resume.pdf` (or update `PROFILE.resumeUrl` in `src/content/profile.ts`).
