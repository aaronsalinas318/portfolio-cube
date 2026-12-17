# Portfolio Cube — Documentation

An interactive portfolio for the browser: a 3D Rubik's cube whose 54 stickers double as
portfolio project tiles. Hovering, filtering and selecting a sticker surfaces the project it
represents; the cube can be orbited with a pointer without accidentally opening a project.

This `docs/` folder is the source of truth for the build. The plan is approved, Step 0 is committed, and
`implementation-guide.md` remains the work queue; features are added one reviewed commit at a time.

## Reading order

| Document                                                             | What it answers                                                                                                                                                   |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [theming-and-design-system.md](./theming-and-design-system.md)       | Typed theme contract, **Editorial Obsidian & Gold** tokens, CSS-variable ↔ 3D bridge, contrast ratios, Rubik typography and loading, and the recipe for adding a palette. |
| [architecture.md](./architecture.md)                                 | Repository layout, Astro islands model, rendering strategy, state ownership, data flow, performance and accessibility strategy.                                   |
| [design-decisions.md](./design-decisions.md)                         | ADR-style trade-offs: raw Three.js vs `@react-three/fiber`, where TanStack Query earns its place, orbit-only vs layer turns, 54-slot mapping, dependency pinning. |
| [data-model.md](./data-model.md)                                     | Project type, sticker/slot indexing scheme, dataset conventions, validation rules, how a CMS or API can replace the static file later.                            |
| [rubik-interaction.md](./rubik-interaction.md)                       | Cube geometry, camera model, pointer pipeline, drag-vs-click classification, hover/active/filter visual states, mobile and keyboard behaviour.                    |
| [implementation-guide.md](./implementation-guide.md)                 | Step-by-step, atomic features with target files, state/data flow, 3D interaction work, mobile/fallback work, verification criteria and commit message per step.   |

## Current state

- Branch `master`, twelve local commits: `first commit`,
  `docs: add design docs, implementation plan and agent brief`,
  `chore: scaffold astro react app with typescript, eslint and vitest`, `doc: theme`,
  `docs: Rubiks font`, `feat(theme): add typed theme system with editorial obsidian and gold palette`,
  `feat(type): add self-hosted Rubik primary typeface`,
  `feat(data): model portfolio projects and map them to cube sticker slots`,
  `feat(portfolio): render server-rendered accessible project list`,
  `feat(cube): mount client-only three.js canvas with static 3d cube`,
  `feat(cube): map project stickers with atlas textures and reserved slots`, and
  `feat(cube): add hover highlight and project tooltip for stickers`. Nothing pushed.
- Astro 7.5.1 + React 19.3.1 builds; `check`, `lint`, `test` and `build` pass.
- The shell renders the hero, static filter chips, the 3D view container and the complete
  server-rendered project list grouped by category, with real `/?project=<slug>` links. The only
  client JavaScript is the `client:only` cube island; the list itself ships no JS.
- The WebGL island mounts on ≥ 768 px when WebGL is available, wiring `ThemeProvider` to a static
  three.js cube with 27 rounded cubies, 54 stickers and theme lighting/contact shadows. A single
  896×1024 atlas texture supplies all sticker cells: 22 projects carry sequential two-digit Rubik
  glyphs, face fill/ink from the theme and a ring/notch on corners and edges; the remaining reserved
  slots show a muted dot. On fine pointers, hovering a bound sticker shows a pointer cursor, a
  per-frame emissive/scale highlight and one decorative HTML tooltip (index, title, summary,
  category) that flips to stay inside the viewport and clears on canvas leave, blur or pointer-down;
  touch gets no hover listeners, and reduced motion snaps the highlight without scaling. Smaller
  screens and missing WebGL show a fallback notice linking to the project list. The cube has no orbit
  controls or project selection yet.
- The typed theme system lives in `src/theme/**` with the Editorial Obsidian & Gold preset, SSR CSS
  bridge, runtime store/provider and tests; `global.css` consumes CSS variables only.
- **Rubik** is self-hosted from `public/fonts/rubik-latin-wght-normal.woff2` with its OFL licence,
  preloaded in `BaseLayout`, declared with `font-display: optional`, and used through the
  `--font-display` / `--font-sans` stacks.
- The pure data layer lives in `src/lib/projects/**`: 22 validated projects in slot order, a frozen
  54-slot builder, lookup/adjacency accessors and `src/lib/filters.ts` for filter predicates, tags and
  token encoding/decoding. Covered by `slots.test.ts` and `filters.test.ts`.
- Static cube geometry lives in `src/lib/cube/geometry.ts` with anchor-transform tests in
  `geometry.test.ts`; `src/lib/webgl.ts` holds the memoised WebGL probe. The sticker atlas lives in
  `src/lib/cube/textures.ts` with UV layout in `src/lib/cube/uv.ts`, covered by `textures.test.ts`.
  `src/lib/pointer.ts` (`isFinePointer`) and `src/lib/motion.ts` (`prefersReducedMotion`) hold the
  hover media-query helpers, covered by `media.test.ts` (55 tests total).
- Node `v26.13.1`, npm `11.20.0`.

## Stack snapshot (verified against the npm registry on 2026-12-11)

| Package                 | Version to install | Note                                          |
| ----------------------- | ------------------ | --------------------------------------------- |
| `astro`                 | `7.5.1`            | Static-first output.                          |
| `@astrojs/react`        | `7.1.10`           | Peer: React 17/18/19.                         |
| `react`, `react-dom`    | `19.3.1` (pinned)  | `@react-three/fiber` 9 requires `>=19 <19.4`. |
| `three`                 | `0.187.0`          | Peer `>=0.156`.                               |
| `@react-three/fiber`    | `9.8.2`            | Peer: React 19, three `>=0.156`.              |
| `@react-three/drei`     | `10.7.9`           | Peer: R3F `^9`, three `>=0.159`.              |
| `@tanstack/react-query` | `5.108.7`          | Deliberately deferred, see ADR-002.           |

TypeScript, ESLint (flat config) and Vitest are wired up in Step 0.

## Definition of done for every feature step

A step is complete only when all of the following hold:

1. `npm run check` passes (Astro + TypeScript diagnostics, zero errors).
2. `npm run lint` passes (zero errors; warnings reviewed).
3. `npm run build` succeeds and the new route renders in `npm run preview`.
4. The step's own verification criteria in [implementation-guide.md](./implementation-guide.md) are met.
5. The behaviour works with the list/fallback path (no WebGL, small screen, reduced motion) where relevant.
6. Exactly one local commit is created, using the message given in the guide. **`git push` is never run.**

## Ground rules

- All UI copy, identifiers, comments, commit messages and docs are in English.
- One small feature per commit, each commit independently buildable and revertable.
- No remote pushes, no force operations, no rebase of published history. `git log` is the review surface.
- No feature is started before the previous one is verified and committed.
