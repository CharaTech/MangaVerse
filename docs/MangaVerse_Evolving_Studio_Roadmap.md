# MangaVerse — Evolving Art Studio Roadmap

**Status:** Living roadmap (P0 foundation in progress)  
**Vision anchor:** MangaVerse is a transformational manga art studio that **evolves on its own** — every creator action teaches the workspace, sharpening style, pacing, and motion over time.

> This roadmap is the source of truth for what is real now vs. planned. AI generation, animation, and blockchain are **roadmap capabilities** (not shipped) until their exit criteria are met.

## Now / Next / Later

```mermaid
flowchart LR
  subgraph NOW["NOW — P0 Foundation (real)"]
    A[Monorepo + quality gates] --> B[Web shell / router / theme / Zustand]
    B --> C[Studio workspace v0\nprompt · brush · panels · animate rails]
    C --> D[API health + auth skeleton\nregister/login/me]
    D --> E[Web ↔ API session\nidentity in studio]
  end

  subgraph NEXT["NEXT — P1 Product Core"]
    E --> F[Persistent users + projects\nPrisma/Postgres]
    F --> G[Manga project model\npages · panels · assets]
    G --> H[Creator studio canvas\npanel layout + asset placement]
    H --> I[Reader view\npage flow + camera-pan]
  end

  subgraph LATER["LATER — Evolving Intelligence & Ownership"]
    I --> J[Style memory\nevolution signals → studio presets]
    J --> K[AI assist adapters\nimage/video/tts behind provider interface]
    K --> L[One-click animate\npage → motion scene]
    L --> M[Ownership & publishing\nMVX + provenance/royalties]
  end
```

## Evolution loop (the product core)

```mermaid
flowchart TD
  Create[Creator acts\nprompt / draw / layout / animate] --> Signal[Record evolution signal]
  Signal --> Profile[Studio profile updates\nstyle · pacing · preferences]
  Profile --> Assist[Studio adapts defaults\npresets · suggestions · layouts]
  Assist --> Create
  Assist --> Output[Manga / motion output]
  Output --> Feedback[Reader + creator feedback]
  Feedback --> Signal
```

## Milestone status

| Milestone                                   | Status            | Reality check                                               |
| ------------------------------------------- | ----------------- | ----------------------------------------------------------- |
| P0 web shell (router/theme/store/studio v0) | **Shipped**       | Real UI, Playwright-verified                                |
| P0 API foundation (health + auth skeleton)  | **Shipped**       | Real Express API, JWT+bcrypt, in-memory store (swap for DB) |
| Web ↔ API session                           | **Shipped**       | Register/login/restore wired end-to-end                     |
| Persistent DB (Prisma/Postgres)             | Planned           | Not built; required for real accounts/projects              |
| Studio canvas + manga project model         | Planned           | Not built                                                   |
| AI image/video/tts adapters                 | Planned (roadmap) | Provider interfaces only; no fake generation                |
| Blockchain ownership/MVX provenance         | Planned (roadmap) | No chain integration shipped                                |
| Mobile/RevenueCat                           | Planned (roadmap) | Spec only                                                   |

## Principles

- **Studio first:** the evolving workspace is the product; everything else serves it.
- **Real over demo:** no fake AI output, no fake on-chain state, no fake persistence.
- **Evolve by evidence:** “evolves on its own” means measured creator signals change studio defaults — implemented incrementally, measured, testable.
- **Adapters at the edges:** AI/blockchain/storage stay behind interfaces so providers can change without rewriting the studio.
