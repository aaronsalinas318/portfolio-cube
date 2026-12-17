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

- Branch `master`; Steps 0 through 9 are complete and committed locally. Nothing is pushed.
- Astro 7.5.1 + React 19.3.1 builds; `check`, `lint`, `test` and `build` pass (81 unit tests).
- The shell renders the hero, filter chips and the complete server-rendered project list grouped by
  category, with real `/?project=<slug>` links. The only client JavaScript is the `client:only`
  `CubeSection` island; the list itself ships no JS.
- The WebGL island mounts on ≥ 768 px when WebGL is available and connects `ThemeProvider` to a
  27-cubie, 54-sticker cube with a single 896×1024 sticker atlas. Sticker faces use the classic
  Rubik palette (white U, yellow D, green F, blue B, red R, orange L) with contrast-checked glyph
  ink; F/U/R/B centre stickers show the React, Linux, Rust and Nest logos from `public/logos/*.webp`
  and act as matching filter shortcuts.
- Interaction covers fine-pointer hover with per-frame emissive/scale lerp and tooltip, orbit
  controls with damping, pinch dolly, reset view and drag-vs-click discrimination, URL-backed
  selection (`?project=<slug>`) with a docked detail panel/bottom sheet, prev/next navigation and
  focus capture/restoration, and URL-backed category/tech filtering (`?filter=<kind>:<value>`) across
  cube, list and panel.
- Below 768 px the experience is list-first: the cube is not mounted until the visitor presses
  "View as 3D cube", and "Back to list" unmounts the canvas and restores focus. WebGL context loss
  pauses rendering and offers a recoverable retry; `prefers-reduced-motion` disables the intro,
  idle motion and lerps. `CubeFallback` explains missing WebGL and links to the project list.
- The typed theme system lives in `src/theme/**` with the Editorial Obsidian & Gold preset, SSR CSS
  bridge, runtime store/provider and tests; `global.css` consumes CSS variables only (no hex literals).
- **Rubik** is self-hosted from `public/fonts/rubik-latin-wght-normal.woff2` with its OFL licence,
  preloaded in `BaseLayout`, declared with `font-display: optional`, and used through the
  `--font-display` / `--font-sans` stacks.
- Pure logic lives in `src/lib/**`: 22 validated projects and the frozen 54-slot builder, filters,
  URL state, cube geometry and pointer gesture classifier, sticker atlas planning, WebGL probe and
  reduced-motion helpers, all covered by Vitest.
- Step 10 (TanStack Query over a static endpoint) remains optional and gated on approval.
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
