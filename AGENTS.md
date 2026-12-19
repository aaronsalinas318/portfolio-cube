# AGENTS.md

Instructions for AI agents working in this repository. Read this file first, then the documents it
points to. Everything written here is in English and that is a project rule, not a preference.

## 1. What this project is

An interactive single-page portfolio built around a **3D Rubik's cube**. Each of the 54 stickers is a
slot that may represent a portfolio project. Visitors can orbit the cube, hover a sticker, filter
projects, and click a sticker (or a list entry) to open that project's detail panel. The same content
always exists as a server-rendered, accessible, indexable list, which is also the fallback on small
screens and devices without WebGL.

Source of truth for design and sequencing:

| File                                | Use it for                                                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `docs/theming-and-design-system.md` | Typed theme contract, **Editorial Obsidian & Gold** tokens, CSS/3D bridge, contrast rules, Rubik typography and loading     |
| `docs/architecture.md`              | Folder layout, rendering/island strategy, state ownership, performance and a11y budgets                                     |
| `docs/design-decisions.md`          | ADRs: why R3F+drei, why TanStack Query is deferred, why the camera orbits instead of turning layers, why 54 half-open slots |
| `docs/data-model.md`                | `Project` / `StickerSlot` types, sticker id scheme, dataset conventions, validation rules                                   |
| `docs/rubik-interaction.md`         | Camera constants, pointer pipeline, drag-vs-click thresholds, visual-state table, mobile/keyboard behaviour                 |
| `docs/implementation-guide.md`      | The atomic step list. **This is the work queue.**                                                                           |

Do not invent an alternative architecture. If a documented decision is wrong, change the document and
the code in the same commit, and say so in the commit body.

## 2. Stack (versions are deliberate)

- Astro `7.5.1` (`output: "static"`) + `@astrojs/react` `7.1.10`
- React / React DOM **pinned `19.3.1`** — `@react-three/fiber@9` requires `react >=19 <19.4`.
  Do not widen this range or run a bulk upgrade.
- three `0.187.0`, `@react-three/fiber` `9.8.2`, `@react-three/drei` `10.7.9` (import narrowly;
  no postprocessing in v1)
- TypeScript strict (+ `noUncheckedIndexedAccess`), ESLint flat config, Prettier, Vitest
- `@tanstack/react-query` `5.108.7`: **installed but deliberately unused until Step 10**, which is
  optional and gated on approval. Do not wrap static data in `useQuery` "for consistency".

## 3. Visual identity (non-negotiable)

The product ships dark-only in v1, **Editorial Obsidian & Gold**. `docs/theming-and-design-system.md`
owns the detail; these are the core semantic tokens (TS → CSS variable):

| Token (TS)        | CSS variable               | Hex       | Use                                                         |
| ----------------- | -------------------------- | --------- | ----------------------------------------------------------- |
| `bgPrimary`       | `--color-bg-primary`       | `#0B0C0E` | Page and canvas background                                  |
| `bgSurface`       | `--color-bg-surface`       | `#14161A` | Panels, cards, cubie plastic                                |
| `borderSubtle`    | `--color-border-subtle`    | `#252932` | Hairlines and dividers                                      |
| `textPrimary`     | `--color-text-primary`     | `#FBF3DA` | Primary text                                                |
| `textSecondary`   | `--color-text-secondary`   | `#A3A8B4` | Metadata and helper copy                                    |
| `accentPrimary`   | `--color-accent-primary`   | `#D7B25E` | Focus, hover, selection — the only “active” signal          |
| `accentSecondary` | `--color-accent-secondary` | `#A83241` | Filter state, secondary tags, error rules — never body text |

- Hex values exist **only** in `src/theme/themes/*.ts`. Components and CSS read
  `var(--color-*)` / `var(--cat-*)`; 3D code reads `useTheme()`. Never a colour literal elsewhere.
- Theme is data: `src/theme/types.ts` is the contract, `registry.ts` the switchboard, `css.ts` the
  DOM bridge. Adding a palette is one theme file plus one registry line, never a component edit.
- The SSR layout injects `themeToCssText(ACTIVE_THEME)` into `<head>`; do not duplicate the palette in
  `global.css`.
- Crimson (`#A83241`) fails text contrast on obsidian (2.98:1). Use it as a fill with cream text, a
  border, or a large mark only.
- Gold on a fill needs dark ink (`--color-on-accent` `#0B0C0E`), not cream.
- Never signal a state with colour alone: pair it with a ring, opacity, label or `aria-*` attribute.
- No pure black or pure white, no rainbow category colours, no glow/bloom in v1. A light theme is an
  extension the contract allows, not a v1 deliverable.

### Typography

**Rubik** is the only UI typeface: headings, body copy, labels, buttons, chips, counters and sticker
glyphs. The shared name with the Rubik's cube is coincidental.

- Stacks are exactly `'Rubik', system-ui, -apple-system, sans-serif` for `--font-display` and
  `--font-sans`; `--font-mono` is reserved for literal code/technical strings, never labels or counters.
- Weights: body `400`, labels/buttons/chips/counters `500`, headings/titles/sticker glyphs `600`.
  Do not use `300`, do not add `700`–`900` without a review. Counters use tabular figures.
- One self-hosted variable Latin WOFF2 in `public/fonts/` plus its OFL licence, preloaded in
  `BaseLayout` with `crossorigin`, declared with `font-display: optional`. No Google Fonts CDN, no
  `@fontsource`, no per-weight files, no italics or non-Latin subsets.
- The canvas atlas waits for `document.fonts.load('600 128px Rubik')` before drawing glyphs; never bake
  a fallback face by accident.
- Do not add a serif display face or a second webfont “for contrast”; hierarchy is weight and size.

## 4. Hard rules

1. **Everything in English**: UI copy, code identifiers, comments, tests, docs, commit messages.
2. **One feature per local commit.** Commit only after verification passes. Keep each commit
   independently buildable and revertable.
3. **NEVER run `git push`**, `git push --force`, or any remote-mutating command. All work stays local
   so the owner can inspect `git log` and check out any earlier commit. Do not amend or rebase
   existing commits either.
4. **Do not skip steps in `docs/implementation-guide.md`**, and do not merge steps without approval.
5. **No new dependencies** without a documented reason (ADR or a note in the commit body).
6. Do not commit unrelated working-tree changes.

## 5. Development commands

```bash
npm run dev       # astro dev, http://localhost:4321
npm run check     # astro check
npm run lint      # eslint . --max-warnings=0
npm run test      # vitest run (pure lib logic only)
npm run build     # astro build
npm run preview   # serve dist/
```

A step is not done until `check`, `lint`, `test` and `build` all pass (test may be empty before
Step 1), plus the manual verification criteria written for that step.

## 6. Code layout intentions

- `src/theme/**` is the colour single source of truth: typed tokens, theme presets, registry, CSS bridge
  and the runtime store/provider. `src/theme/themes/*.ts` is the only place a hex may appear.
- `src/lib/**` is framework-free, pure, unit-tested logic: `projects/slots.ts` (slot mapping,
  validation), `cube/geometry.ts` (face/row/col → position/quaternion), `cube/pointer.ts`
  (drag vs click classifier), `filters.ts`, `url-state.ts`, `webgl.ts`. No React, no DOM globals at
  module scope (accept injected `{x, y, time, pointerId, button}` instead of events). Pure colour
  consumers take `ThemeTokens` as an argument instead of importing the active theme.
- `src/components/**` renders and wires events only. No business rules in components.
- `public/fonts/` holds the single Rubik variable WOFF2 and the OFL licence; `BaseLayout` preloads it.
- Components never import `projects.data.ts` directly; they go through `src/lib/projects/index.ts`.
- Server-rendered content lives in `.astro` / non-island React; the 3D layer is the only
  `client:only="react"` island.

## 7. Non-negotiable implementation constraints

- **SSR safety:** three.js/R3F must never be evaluated during build. Mount the canvas with
  `client:only="react"`; never reference `window` / `document` / `WebGLRenderingContext` at module
  scope. Probe WebGL through `src/lib/webgl.ts` before mounting.
- **Theme bridge:** colours are resolved once from `ACTIVE_THEME`. The static build injects CSS
  custom properties; runtime switching rewrites them and notifies `useTheme()`. Never add a colour
  literal to a component, CSS rule, SVG fill or three.js prop. Pure modules receive tokens, they do not
  read the active theme.
- **Typography:** Rubik is the only UI typeface, loaded from `public/fonts/` with a preload and
  `font-display: optional`. No third-party font requests, no runtime font loading in components, and no
  text drawn to canvas before the font is ready.
- **Drag must not select.** `OrbitControls` handles the drag; selection is decided by the pure
  classifier in `src/lib/cube/pointer.ts` with **8 px cumulative movement** and **500 ms** limits.
  Drag over a sticker still orbits (no `stopPropagation`). Do not rely on R3F `onClick` for this.
- **URL is state:** `?project=<slug>` and `?filter=<kind>:<value>` via `history.replaceState`, with
  `popstate` handling. No router. Invalid project slugs are normalised away, not 404'd.
- **54 stickers always render.** Unbound slots are "reserved" tiles: they keep their face colour
  and stay blank (except the fixed F/U/R/B centre face marks) so the cube always reads as a real,
  solved Rubik's cube, never hoverable or clickable. Slot ids are `face + row + col` (`F00`…`L22`),
  typed as a template literal so typos fail typecheck. Duplicate or invalid slot assignments must
  fail the build.
- **Visual states** follow `docs/rubik-interaction.md` §5, precedence
  selected > hovered > filtered-out > featured/reserved > default. Per-frame animation values
  (emissive, scale) are lerped in `useFrame`/refs; they must not be React state.
- **Accessibility:** the canvas is `aria-hidden`; the list is the keyboard and screen-reader path with
  real `<a href>`. Detail panel is a labelled dialog, `Esc` closes, focus is moved in and restored.
  Filter chips are buttons with `aria-pressed`; counts announce via `aria-live="polite"`.
- **Mobile:** below 768 px the experience is list-first; the cube is mounted only after the user
  presses "View as 3D cube", inside a fixed-height viewport. No horizontal scroll at 360 px.
- **Reduced motion:** no intro spin, no idle motion, no lerped transitions.

## 8. Commit conventions

Conventional Commits, imperative, scoped where useful, e.g.:

```
feat(cube): map project stickers with atlas textures and reserved slots
feat(portfolio): open project detail panel from cube selection with url state
perf(cube): render on demand and tune 3d scene budget
```

One logical feature per commit, no unrelated formatting. Never squash the step history; the commit
sequence is the review artefact.

## 9. Current status

Steps 0, 0b, 0c, 1, 2, 3, 4, 5 and 6 complete: Astro + React + TypeScript scaffold with pinned
dependencies, ESLint/Prettier/Vitest, the typed theme system (`src/theme/**`) with the Editorial
Obsidian & Gold preset, SSR CSS-variable bridge, runtime store/provider, and `global.css` consuming
CSS variables with no hex literals, the self-hosted Rubik variable font, preload, `@font-face` and
weight rules, the pure data layer (`src/lib/projects/**`, `src/lib/filters.ts`) with the real L-EFCS
site and L-EFCS projects, the frozen 54-slot builder, validation and filter helpers, the
server-rendered accessible shell with static filter chips and the grouped project list, and the
client-only WebGL island rendering a static 27-cubie cube with a single 896×1024 sticker atlas (project glyphs in Rubik 600, classic Rubik
face colours and contrast-checked inks, blank face-coloured reserved tiles with F/U/R/B centre face
marks, no gold sticker rings),
theme lighting, contact shadows, a WebGL
probe, error boundary and responsive fallbacks. Step 5 adds fine-pointer-only sticker hover with
per-frame emissive/scale lerp, pointer cursor management, an aria-hidden viewport-clamped project
tooltip and cleanup on pointer-down/canvas-leave/window-blur; reduced motion snaps the highlight
without scale, and touch receives no hover handlers. Step 6 adds constrained orbit controls with
damping, pinch dolly, a 500 ms reset view control (`R` when the stage is focused), a 900 ms intro
settle disabled under reduced motion, and a pure unit-tested gesture tracker (8 px cumulative
threshold, 500 ms tap cap, multi-touch cancellation, primary button only). Step 7 adds URL-derived
selection via `?project=<slug>` (`history.replaceState` + `popstate`, unknown-slug normalisation),
an accessible labelled detail panel (docked aside ≥ 1024 px with camera offset lerp, bottom sheet
below with internal scrolling and body scroll lock, prev/next dataset navigation, links), selected
sticker emissive/lerp/push-out states, list row `aria-current="true"` with scroll-into-view, focus
capture and restoration, and `Esc`/close-button/empty-space/popstate closing. Step 8 adds shareable
category and tech filtering via `?filter=<kind>:<value>` (`history.replaceState` + `popstate`, unknown
filters normalised), interactive `aria-pressed` chips derived from `deriveTags()` with a single
`aria-live="polite"` count, client-side filtering of the server-rendered list independently of WebGL,
grey filtered atlas variants and low-emissive non-interactive stickers with guarded taps, selected
projects surviving mismatched filters with a panel "Clear filter" hint, and sticky horizontally
scrollable mobile chip rows; face centre stickers on F/U/R/B always display the Magick-converted
React, Linux, Rust and Nest logos from `public/logos/*.webp`, even when reserved, falling back to
the project glyph or blank face when needed.
Step 9 completes the functional scope: below 768 px the cube is list-first behind a "View as 3D
cube" opt-in with a "Back to list" control that unmounts the canvas and restores focus, the island
uses an SSR-safe `useReducedMotion` hook and instant state changes under reduced motion, WebGL
context loss pauses rendering, shows a recoverable notice and attempts one restore, the fallback
and shell copy are final, and global CSS adds `sr-only`, forced-colors and mobile safe-area rules.
The cube stickers use the classic Rubik face palette (white U, yellow D, green F, blue B, red R,
orange L) with contrast-checked ink. Step 10 (TanStack Query over a static endpoint) remains optional
and gated on explicit approval. README covers setup, scripts, content editing and local-only commits.

Keep `docs/` truthful: when shipped behaviour diverges from a document, fix the document in the same
commit as the code.
