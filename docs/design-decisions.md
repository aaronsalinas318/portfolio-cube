# Design Decisions (ADR log)

Each decision records the context, the options, the choice, and what would make us revisit it.
Numbers are stable; later docs reference them (`ADR-001`, …).

---

## ADR-001 — `@react-three/fiber` + `@react-three/drei` over raw Three.js

**Decision: use R3F + drei (selectively).**

**Context.** The cube has ~81 meshes, per-mesh hover/selection state, an animated camera and a
React UI around it. The team writes React/TypeScript, and Astro already has the React integration.

**Options.**

| | Raw Three.js | R3F + drei |
| --- | --- | --- |
| Control over render loop | Total; manual `requestAnimationFrame`, disposal, resize. | `useFrame`, `useThree`, still full access to the scene. |
| Boilerplate | High: scene/camera/renderer setup, resize observer, raycasting for hover/pick, dispose on unmount, 54 objects to track manually. | Low: `<Canvas>`, declarative meshes, built-in raycaster and pointer events (`onPointerOver`, `onPointerDown`). |
| State ↔ 3D sync | Manual subscriptions; easy to leak or desync. | React state is the 3D state; hover/selection re-render only the affected sticker. |
| Bundle (gz, approx.) | three only, ~160 KB | three + R3F + drei subset, ~230–280 KB |
| Debug tooling | Good, but you build it. | `r3f-perf`, drei helpers, scene graph inspectable in React DevTools. |
| Escape hatch | — | Everything raw is still available via `useThree`; no lock-in. |
| Astro integration | Works, but you own all lifecycle code inside a `useEffect`. | Same `client:only` island, but lifecycle is idiomatic. |

**Choice rationale.** The interaction quality bar (per-sticker hover, drag-vs-click, camera
animation, reduced motion) is exactly where imperative Three.js code becomes error-prone. R3F gives
us event handling and React reconciliation for free; drei gives `OrbitControls` and rounded cubie
geometry without hand-writing shaders. The cost is ~60–100 KB gz, which is acceptable for a site
whose entire premise is a 3D hero. drei is imported narrowly so tree-shaking keeps it honest.

**Revisit if.** The bundle budget is blown after tree-shaking, or drei's `OrbitControls` fights our
drag-vs-click logic badly enough that a ~120-line custom orbit controller is simpler.

**Consequence.** All 3D code lives in `client:only` islands. `lib/cube/*` stays framework-free so the
maths is testable without R3F.

---

## ADR-002 — TanStack Query: deferred, and what it must not become

**Context.** The dataset is a local TypeScript module, known at build time. The site is statically
generated. There is no server, no mutation, no auth, no pagination.

**Evaluation of where it genuinely adds value.**

| Concern | Value with a static local dataset |
| --- | --- |
| Caching / deduplication | **None.** The module is imported once; there is no network. |
| Loading & error states | **None.** Nothing can fail. |
| Background refetch / staleness | **None.** Data changes only on deploy. |
| Devtools inspection | Marginal, and misleading when there is no fetch. |
| Future swap to a CMS/API | **Real, but only then.** A repository abstraction can provide this without Query today. |

Running `useQuery` over an in-memory array would add a provider, a client instance and an artificial
async boundary around data that is already synchronously available — purely ceremonial.

**Decision.**

1. **v1 (Steps 1–9): no TanStack Query.** Components read the typed dataset through
   `src/lib/projects/index.ts`, which exposes a single `getProjects()` accessor. That accessor is the
   seam: later it can become async without touching UI code.
2. **Step 10 (optional, explicitly reviewed before starting):** introduce Query **only if** the
   project moves to a fetched source. The concrete, non-over-engineered shape:
   - Astro endpoint `src/pages/api/projects.json.ts` serialises the same validated dataset at build.
   - `src/lib/projects/query.ts` exports `projectsQueryOptions = queryOptions({ queryKey: ["projects"],
     queryFn: fetchProjects, staleTime: Infinity })`.
   - The island receives the already-known dataset as `initialData` (serialised by Astro), so **first
     paint has no spinner and no request waterfall**; Query's cache then serves navigation within the
     SPA-less page and deduplicates any later refetch.
   - A single `<QueryClientProvider>` wraps only cube-related UI, created per island via `useState`,
     with `refetchOnWindowFocus: false` (a portfolio does not need it).
3. **Never:** Query for hover/selection/filter state (that is URL state), Query for the slot mapping
   (pure derivation), Query for the intro animation, React Query Devtools in production builds.

**Revisit if.** Content will be edited without a deploy (CMS/API) or per-visitor data appears
(views, likes). Then Step 10 becomes mandatory rather than optional.

---

## ADR-003 — Orbit the camera, do not turn cube layers (v1)

**Context.** "Rubik's cube" implies layer turns. But layer turns would (a) scramble the 6-faces-per-
category mapping, (b) make "which project is on top" depend on move history, (c) require a full
cubie permutation model, solved-state detection and animation queueing, and (d) make clicking and
hit-testing depend on transient transforms.

**Options.**

1. **Free layer turns** (real puzzle): highest spectacle, highest complexity, mapping stays valid only
   because each sticker carries its project — but the cube can end up scrambled and ugly, and faces
   stop corresponding to categories.
2. **Orbit-only** (camera moves, cube is static): every sticker keeps a fixed world position, so
   picking is stable, the mapping is readable, and there is nothing to "break". Spectacle comes from
   the intro animation and depth, not from turns.
3. **Scripted turns** (auto-solve intro, no user turns): nice middle ground, but still needs the
   permutation model for the script.

**Decision: option 2 for v1**, plus a scripted, non-interactive intro flourish that is pure camera
motion. The cube is "solved" forever, which is a feature for a navigation surface.

**Consequences.**

- Orbit is implemented with `OrbitControls` with pan disabled, zoom clamped, and polar angle limited
  so a visitor cannot flip under the floor or lose the cube.
- "Drag orbits, click selects" is honest: the drag moves the camera, and a sticker's projected
  position is only used for hit-testing.
- Extension path for option 1 is documented in [rubik-interaction.md](./rubik-interaction.md) §9:
  a `cubies` state array, quarter-turn animations, and slot ids that travel with cubies — deliberately
  not built now.

---

## ADR-004 — 54 sticker slots, half-open mapping

**Context.** The brief says each cell represents a project. A 3×3×3 cube has 54 stickers. Real
portfolios rarely have exactly 54 entries, and a 2×2 cube (24 stickers) would look like a toy and
reduce tap target quality on the reading plane.

**Decision.**

- **Always render a full 3×3×3 cube with 54 sticker slots.** Each slot has a stable id
  (`F10`, `R22`, … see [data-model.md](./data-model.md)).
- A slot is either **bound** to exactly one project or **unbound**. Unbound slots render as
  blank face-coloured stickers with low emissive and no glyph, `aria-hidden` in the list equivalent,
  and are not clickable. They keep the cube looking like a solved Rubik's cube, not like broken data.
- Convention: **one face = one category** (e.g. front "Web", right "Open Source"), which makes the
  cube legible before any filtering. Up to 9 projects per face. The layout is data-driven, so a face
  may mix categories if the dataset says so; the category convention is a guideline, enforced only
  softly by validation warnings.
- Binding is explicit in the dataset: a project declares its `slot`. Duplicate slot ids or unknown
  ids fail the build.
- Corners and edges are slightly more prominent (larger visual accent), so "featured" projects can be
  placed there deliberately.

**Alternatives rejected.** Auto-assigning projects round-robin across 54 slots (duplicates confuse
"one cell = one project"); shrinking the cube to 2×2 (fewer projects, worse legibility); hiding empty
faces behind gradients (hides information, looks accidental).

**Revisit if.** The dataset exceeds 54 projects → introduce a second cube "page" with a face selector,
or facet the data with the existing filter system.

---

## ADR-005 — Version pinning and dependency choices

- `react` / `react-dom` pinned to **19.3.1**: `@react-three/fiber@9` declares `react >=19 <19.4`.
  Floating to React 19.4+ would break the peer contract; a caret range that resolves to 19.4 must be
  avoided (use exact pins or `~19.3.1`).
- `astro@7`, `@astrojs/react@7`, `three@0.187`, `@react-three/drei@10` — three's release cadence is
  fast; drei aligns to it. Pin `three` exactly and upgrade deliberately with a visual check.
- **No** animation library (Framer Motion) in v1: CSS transitions plus drei/R3F camera lerps cover
  the needs (~0 KB extra vs ~30 KB). Revisit only if panel choreography grows.
- **ESLint flat config + Prettier**: lint must mean something in the "verify lint passes" rule, so it
  is installed in Step 0, not retrofitted.
- **Vitest** for pure modules only (`geometry`, `pointer`, `slots`, `filters`). No browser-mode or
  visual-regression tests in v1; the 3D layer is verified manually against a written checklist.

---

## ADR-006 — Theme as typed data with a CSS-variable bridge

**Context.** Colour is used by two renderers with different consumption models: the DOM wants CSS
custom properties, Three.js wants resolved colour strings for materials and lights. Duplicating the
palette (one CSS block, one TS object) guarantees drift; making every 3D component read CSS variables is
impossible (WebGL does not compute `var()`), and a page-level React provider cannot wrap Astro's
server-rendered DOM.

**Options.**

1. **CSS-only tokens** plus a TS mirror for three.js. Simple to start, but two sources of truth that
   drift silently, and no typed guarantee that a theme defines all six faces.
2. **React context only.** Idiomatic inside an island, but the server-rendered list can only consume
   CSS, and Astro pages cannot mount the provider around static markup without a React island.
3. **Typed theme object → generated CSS variables (SSR) + runtime store → context.** One data source;
   DOM reads variables, 3D reads the same object through `useTheme()`.

**Decision: option 3.**

- `src/theme/types.ts` is the contract; `src/theme/themes/*.ts` is the only place hex values live.
- `themeToCssText(ACTIVE_THEME)` is injected into `<head>` at build time, so first paint is correct
  with JavaScript disabled; no CSS/TS mirror exists to drift.
- A tiny external store (`src/theme/store.ts`) holds the active theme id; `ThemeProvider` bridges it to
  React with `useSyncExternalStore`, rewrites `:root` variables and re-renders 3D consumers.
- Pure logic receives `ThemeTokens` as an argument (`buildSlots`, `textures`), so it never imports
  React and stays testable in Node.
- `src/tests/theme.test.ts` enforces token shape, registry parity, contrast pairs and a source scan that
  forbids hex literals in components and `global.css`.

**Trade-offs.** A small amount of plumbing (registry + bridge + store) and a build-time inline style
block. In exchange, adding a palette is one file and one registry line, and the cube cannot fall out of
sync with the page.

**Revisit if.** A theme needs per-component structural changes (not just colour), or runtime switching
becomes user-facing enough to need persistence and a proper selector UI; both fit the existing store
without changing the contract.

---

## ADR-007 — Self-host Rubik and load it without font-swap CLS

**Context.** The visual identity requires one geometric sans, Rubik, across headings, body, labels and
counters. The portfolio is a first-impression page, so typography matters, but text must not jump while
the font loads (CLS) or disappear (`font-display: block`). The site is static, English-only and has no
CMS or server font pipeline.

**Options.**

1. **Google Fonts CDN.** Zero repo assets, but adds third-party DNS/TLS and privacy exposure, makes the
   critical path depend on another origin, and still needs `preload` plus metric work.
2. **`@fontsource-variable/rubik`.** Vite fingerprints and bundles the font and CSS, but adds a
   dependency for one static file and hides the `@font-face`/preload pairing behind imports.
3. **Self-host one variable WOFF2 with an explicit `@font-face` and preload.** No dependency, full
   control of subset, `font-display` and cache, and the preload URL is a literal that cannot drift.

**Decision: option 3, with `font-display: optional`.**

- `public/fonts/rubik-latin-wght-normal.woff2` is the official Rubik variable font (weight `300 900`,
  normal style, Latin subset); `public/fonts/Rubik-OFL.txt` ships the SIL OFL 1.1 licence.
- `BaseLayout` preloads it with `as="font" type="font/woff2" crossorigin`; `global.css` declares it with
  `unicode-range` and `font-display: optional`.
- `optional` prevents a swap, so there is no FOUT and no font-swap CLS. The same-origin preload normally
  wins the short block window; on a very slow first visit the exact fallback stack
  `'Rubik', system-ui, -apple-system, sans-serif` remains for that page load, which is readable and
  stable.
- One variable file covers every used weight (400/500/600); no static weight files, no italics, no
  non-Latin subsets because all copy is English.
- The canvas atlas awaits `document.fonts.load('600 128px Rubik')` before drawing glyphs, so textures do
  not bake a fallback face.

**Trade-offs.** Rubik may be absent on a slow first load (by design) and the asset is a binary in the
repository. In exchange there is no third-party request, no dependency, no CLS, and the font policy is
reviewable in one `@font-face` block plus one preload tag.

**Revisit if.** First-visit Rubik becomes a hard brand requirement on slow connections; then switch to
`font-display: swap` with a local metric-overridden fallback face and re-verify CLS. Also revisit if the
UI needs italics, another script, or more than the variable weight axis.
