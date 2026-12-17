# Step-by-Step Implementation Guide

Each step is a **single local commit**, independently buildable and revertable. No `git push` at any
point. Steps are ordered so every one leaves the app in a shippable state, and so the riskiest
concern (WebGL in Astro) is proven early with the smallest possible scene.

Command contract used by every step:

```bash
npm run check   # astro check + tsc --noEmit
npm run lint    # eslint
npm run build   # astro build
npm run test    # vitest run (pure logic)
```

Step 0 creates these scripts; every later step must pass all four (test may be a no-op "0 tests"
until Step 1, which adds the first suite).

Estimated total: 13 required commits + 1 optional (Step 10); Step 0b establishes the typed theme system
and colour palette after the scaffold, and Step 0c adds the self-hosted Rubik typeface, both before any
UI or 3D work depends on colour or type. Should the reviewer prefer, Steps 5 and 6 can merge; they are
split because hover and orbit fail for different reasons and are easier to verify (and revert)
separately.

Playbooks: [theming-and-design-system.md](./theming-and-design-system.md) for colour, tokens, the CSS
bridge, typography and the Rubik loading rules; [architecture.md](./architecture.md) for where the font
asset and preload live.

---

## Step 0 — Project scaffold, tooling and empty shell

**Goal.** An Astro + React + TypeScript app that builds, with lint/typecheck/test wired, and no
portfolio features yet.

**Target files / actions**

- `npm create astro@latest . -- --template minimal --typescript strict --no-install --no-git`
  (the repo already has `.git` and `docs/`; keep the existing history).
- Install: `astro@7.5.1`, `@astrojs/react@7.1.10`, `react@19.3.1`, `react-dom@19.3.1`,
  `three@0.187.0`, `@react-three/fiber@9.8.2`, `@react-three/drei@10.7.9`.
  Dev: `typescript`, `@types/react`, `@types/react-dom`, `@astrojs/check`, `eslint`,
  `typescript-eslint`, `eslint-plugin-astro`, `eslint-plugin-react-hooks`, `prettier`,
  `prettier-plugin-astro`, `vitest`.
- `astro.config.mjs`: `integrations: [react()]`, `output: "static"`.
- `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, path alias `@/* → src/*` (mirrored in
  `astro.config.mjs` via `vite.resolve.alias` so Astro and Vitest agree).
- `eslint.config.js` flat config covering `**/*.{ts,tsx,astro}` and `src/**/*.tsx` with react-hooks.
- `package.json` scripts: `dev`, `build`, `preview`, `check` (`astro check`), `lint`
  (`eslint . --max-warnings=0`), `test` (`vitest run`), `format`.
- `.gitignore` (node_modules, dist, .astro, .env*).
- `src/layouts/BaseLayout.astro` with `<html lang="en">`, title, meta description, viewport, skip
  link and `<slot />`; `src/pages/index.astro` with a placeholder heading rendered through the layout.
- `src/styles/global.css`: design tokens only — spacing scale, radii, placeholder font stacks, type scale,
  `prefers-reduced-motion` reset. No component styling yet and no colour literals; colours arrive with
  the Step 0b theme bridge, and the Rubik `@font-face` plus final stacks arrive with Step 0c. Step 0
  shipped placeholder values; the later steps remove them.
- Delete the scaffold's starter assets/components that are not used.

**Data / state flow.** None. Static page, no islands.

**3D interactions.** None.

**Mobile / fallback.** `global.css` sets `overflow-x: hidden`, fluid type via `clamp()`, and a
`min-height: 100dvh` shell so later layout work does not fight iOS viewport units.

**Verification criteria**

1. `npm run dev` serves `/` with the placeholder heading; `view-source` shows server-rendered HTML.
2. `npm run check`, `npm run lint`, `npm run build`, `npm run preview` all pass.
3. `dist/` contains no `three.js` code and `/` references no scripts. Astro still emits the React
   renderer's client chunk for the integration (measured: 220 KB raw / 68 KB gz, unreferenced by the
   page); record the number rather than treating it as a failure, or revisit the integration order.
4. `git status` shows only intended scaffold files; `docs/` is untouched.

**Commit.** `chore: scaffold astro react app with typescript, eslint and vitest`

---

## Step 0b — Typed theme system and Editorial Obsidian & Gold preset

**Goal.** Establish colour as a typed, pluggable data contract before any UI or 3D work: theme schema,
registry, `editorialObsidianGold` preset, SSR CSS-variable bridge, runtime store/provider and tests.
No visible layout change; the shell simply adopts the palette.

**Target files**

- `src/theme/types.ts` — `Theme`, `ThemeTokens`, `StickerFace`, `StickerPalette`, `LightingTokens`,
  `StickerEmissiveTokens`. No React imports.
- `src/theme/themes/editorial-obsidian-gold.ts` — the default palette with the exact values in
  `theming-and-design-system.md` §4, including `stickerPalette`/`stickerInk` for the six faces and the
  lighting tokens.
- `src/theme/registry.ts` — `themes` map, `ThemeId`, `DEFAULT_THEME_ID`, `ACTIVE_THEME`, `getTheme()`.
- `src/theme/css.ts` — `themeToCssVariables()`, `themeToCssText(theme, selector = ':root')` and
  `applyThemeToElement()`; pure/string functions stay DOM-free at module scope.
- `src/theme/store.ts` — `getActiveTheme()`, `setActiveTheme()`, `subscribeToTheme()`; a tiny external
  store so DOM CSS and the canvas can switch together.
- `src/theme/ThemeProvider.tsx` — subscribes with `useSyncExternalStore`, applies variables and
  `color-scheme` to `document.documentElement`, exports `useTheme()`.
- `src/theme/index.ts` — barrel for React components (`useTheme`, `ThemeProvider`, types); pure modules
  must import `@/theme/types` with `import type` and receive tokens as arguments.
- `src/styles/global.css` — spacing/type/radii/motion only; every colour is
  `var(--color-*)`/`var(--cat-*)`; zero hex literals, including the vignette.
- `src/layouts/BaseLayout.astro` — injects `themeToCssText(ACTIVE_THEME)` as an inline `<style>` in
  `<head>` so the palette is correct on first paint with no JS.
- `src/tests/theme.test.ts` — token validation, registry parity, contrast pairs, CSS variable mapping
  and a source scan forbidding hex literals in components and `global.css`. Contrast helper lives in
  the test file (no production colour maths).
- `docs/theming-and-design-system.md` — already the source of truth; update it in the same commit if
  an implementation detail changes.
- Do **not** create `src/lib/theme.ts`; superseded by `src/theme/`.

**Data / state flow.** Build time: `ACTIVE_THEME → themeToCssText → <style>` in the static HTML.
Runtime: `DEFAULT_THEME_ID` seeds the store; `ThemeProvider` subscribes and rewrites `:root` variables
plus `color-scheme` when `setActiveTheme(id)` is called. No persistence in v1 (a localStorage/cookie
choice is a later extension).

**3D interactions.** None in this step. The tokens are the contract: Step 3 reads
`canvasClearColor` and `lighting` via `useTheme()`; Step 4 reads `stickerPalette`, `stickerInk`,
`stickerReserved` and `stickerEmissive`.

**Mobile / fallback.** The SSR style block works without JavaScript and on every device. Confirm text
stays ≥ 16 px effective and the vignette introduces no horizontal overflow at 360 px.

**Verification criteria**

1. `view-source:` of `/` contains a `:root` block with `--color-bg-primary: #0B0C0E`,
   `--color-bg-surface: #14161A`, `--color-border-subtle: #252932`, `--color-text-primary: #FBF3DA`,
   `--color-text-secondary: #A3A8B4`, `--color-accent-primary: #D7B25E`,
   `--color-accent-secondary: #A83241` and all six `--cat-*` values.
2. `grep -RnE '#[0-9A-Fa-f]{3,8}' src/components src/styles/global.css` prints nothing; only
   `src/theme/themes/**` owns hex values.
3. DevTools: `getComputedStyle(document.documentElement).getPropertyValue('--color-accent-primary')`
   returns the theme's accent value (`#D7B25E` or its normalised equivalent) with JS disabled and
   enabled.
4. `theme.test.ts` passes and fails if a theme value, face palette entry or CSS variable mapping drifts;
   core contrast pairs are enforced for every registered theme.
5. Adding a second registered theme and pointing `DEFAULT_THEME_ID` at it changes the DOM palette and
   the unit-test expectations with no component edit; runtime switching is proven once `ThemeProvider`
   mounts in Step 3.
6. `check`/`lint`/`test`/`build` pass; `/` still renders server-side with no JS and no hydration error.

**Commit.** `feat(theme): add typed theme system with editorial obsidian and gold palette`

---

## Step 0c — Self-host Rubik as the primary typeface

**Goal.** Make Rubik the single UI typeface on every surface (headings, body, labels, counters) with one
self-hosted variable font, a preload and `font-display: optional`, so there is no third-party request,
no FOUT and no font-swap CLS. No layout or component feature changes.

**Target files / actions**

- `public/fonts/rubik-latin-wght-normal.woff2` — official Rubik variable font, normal style, weight axis
  `300 900`, Latin subset. One file serves 400/500/600; do not add static weight files or italics.
- `public/fonts/Rubik-OFL.txt` — SIL Open Font License 1.1 shipped beside the font.
- `src/styles/global.css` — add the `@font-face` from `theming-and-design-system.md` §9.3
  (`font-display: optional`, `unicode-range` for Latin plus UI punctuation); set
  `--font-display`/`--font-sans` to exactly `'Rubik', system-ui, -apple-system, sans-serif`; keep
  `--font-mono` for code only; set body `400`, labels/buttons/chips/counters `500`, headings and sticker
  glyphs `600`; body `line-height 1.6`, headings `1.15`; counters use `font-variant-numeric:
tabular-nums`. No serif display face.
- `src/layouts/BaseLayout.astro` — preload `/fonts/rubik-latin-wght-normal.woff2` with
  `as="font" type="font/woff2" crossorigin` before the stylesheet links.
- `src/pages/index.astro` — no structural change; the existing heading/body adopt Rubik through tokens.
- Docs: keep §9 of `theming-and-design-system.md`, this step and ADR-007 truthful if the asset or
  loading strategy changes.

**Data / state flow.** None. The font is a static asset; the preload is part of the document head and
works with JavaScript disabled. No `document.fonts` work in this step (the canvas does not exist yet).

**3D interactions.** None. The contract for Step 4: the sticker atlas awaits
`document.fonts.load('600 128px Rubik')` before drawing and centres glyphs with `ctx.measureText()`.

**Mobile / fallback.** `font-display: optional` keeps the exact fallback stack for that page load if the
preloaded font is not ready; no swap, therefore no CLS. Verify at 360 px that Rubik's larger x-height
does not cause overflow and that body copy remains ≥ 16 px effective.

**Verification criteria**

1. `dist/` contains the `.woff2` and the OFL text; `view-source` shows the preload in `<head>` before the
   stylesheet, with `crossorigin`.
2. Network: exactly one font request, served from this origin. No `fonts.googleapis.com`,
   `fonts.gstatic.com`, `@fontsource` or other third-party font request.
3. `document.fonts.check("600 16px Rubik")` is true after load; computed `font-family` on `body`, `h1`
   and a counter starts with `Rubik`; 400/500/600 render from the single file.
4. Lighthouse mobile with cache disabled and Slow 4G: CLS ≤ `0.01` (target `0`) and no visible font
   swap. Blocking `/fonts/*` shows the fallback stack with readable text, no invisible text and no
   layout shift.
5. A live filter/count update does not shift surrounding content (tabular figures); no UI label or
   counter uses the monospace stack.
6. `public/fonts/` contains no extra weight, italic or non-Latin subset files.
7. `check`/`lint`/`test`/`build` pass; `/` still renders server-side with no JS and takes Rubik from
   CSS alone.

**Commit.** `feat(type): add self-hosted Rubik primary typeface`

---

## Step 1 — Project domain model, dataset and slot builder (logic only)

**Goal.** The entire data layer, testable without a browser. No UI change.

**Target files**

- `src/lib/projects/types.ts` — `Project`, `StickerSlot`, `CubeFace`, `StickerId`, `ProjectCategory`.
- `src/lib/projects/projects.data.ts` — seed dataset of **18–24 realistic projects** (all English,
  plausible titles/summaries/tech), spread over six faces, leaving some reserved slots.
- `src/lib/projects/slots.ts` — `buildSlots(projects, tokens)`, `getProjects()`, `getProjectBySlug()`,
  `getAdjacentProjects()` (dataset order, skipping reserved), `assertValidDataset()`. `tokens` is the
  `ThemeTokens` argument used to resolve each slot's accent; the module never imports `@/theme` at
  runtime.
- `src/lib/projects/index.ts` — the public accessor seam (ADR-002; components never import the array).
- `src/lib/filters.ts` — pure `matchesFilter(project, filter)`, `deriveTags(projects)`,
  `filterCount()`, plus encode/decode of `category:web` / `tech:three-js` strings.
- `src/tests/slots.test.ts`, `src/tests/filters.test.ts`.

**Data / state flow.** `projects.data.ts → assertValidDataset → buildSlots(projects, ACTIVE_THEME.tokens)
→ frozen StickerSlot[54]`. Everything is a pure function of the dataset and tokens; nothing is stored at
runtime.

**3D interactions.** None (but `buildSlots` output is exactly the shape the cube consumes in Step 4).

**Mobile / fallback.** N/A.

**Verification criteria**

1. `buildSlots` returns exactly 54 slots in `U,D,F,B,R,L` × row-major order; `--expected count` asserted.
2. Tests prove: duplicate slot rejected, unknown slug rejected, bad URL scheme rejected, reserved slots
   have `project: null`, `edgeType` correct for `F00`/`F01`/`F11`, accent resolved from the theme's
   `stickerPalette` for the project's category, and `CubeFace` agrees with the theme's `StickerFace`
   union.
3. `getAdjacentProjects` wraps correctly and skips reserved slots.
4. `npm run test` passes; `check`/`lint`/`build` pass.
5. No component imports `projects.data.ts` (checked by a grep in review; only `lib/projects/index.ts`
   and tests may).

**Commit.** `feat(data): model portfolio projects and map them to cube sticker slots`

---

## Step 2 — Static accessible shell and project list

**Goal.** The complete portfolio content, indexable and usable with JS disabled, before any 3D.

**Target files**

- `src/pages/index.astro` — hero heading/intro copy, `<FilterBar />` placeholder, `<ProjectList />`,
  and a reserved, empty `<div id="cube-root">` with a short "3D view" note.
- `src/components/ProjectList.tsx` — server-rendered, no hooks: grouped by category, each project a
  real `<a href={"/?project=" + slug}>` with index, title, summary, year, tech chips.
- `src/components/FilterBar.astro` (static version; becomes interactive in Step 8).
- `src/styles/global.css` — list typography in Rubik (body `400`, titles/labels `500`, counters with
  tabular figures), card grid (1 col < 640 px, 2 cols ≥ 640, 3 ≥ 1024), focus-visible gold rings, AA
  contrast against the dark palette (dark-only product, no light theme).

**Data / state flow.** `getProjects()` at build time → HTML. Links are query-string deep links, which
Step 7 will honour after hydration.

**3D interactions.** None.

**Mobile / fallback.** The list _is_ the fallback; verify at 360 px width that no horizontal scroll
appears and tap targets are ≥ 44 px.

**Verification criteria**

1. `curl -s localhost:4321 | grep -c 'atlas-engine'` (or equivalent) shows project HTML in the static
   response — content is not client-rendered.
2. `view-source` shows all 18–24 projects and their links.
3. With JS disabled in a browser, the full list is readable and links change the URL.
4. Lighthouse (mobile) accessibility ≥ 95, SEO ≥ 95 and CLS ≤ `0.01` on this shell; all list text is
   Rubik, with no third-party font request.
5. Keyboard tab order moves through cards in visual order with a visible focus ring; list indices and
   counts align on tabular figures.

**Commit.** `feat(portfolio): render server-rendered accessible project list`

---

## Step 3 — Client-only WebGL island with a static cube

**Goal.** Prove the Astro↔Three.js integration: a real cube renders on the client, never during SSR,
and degrades safely.

**Target files**

- `src/components/PortfolioCube.tsx` — island root: wraps the tree in `<ThemeProvider>`, `supportsWebGL()`
  probe, `Suspense` fallback, error boundary, `<Canvas dpr={[1,2]} camera={{ fov: 38, position:
[4.6,3.92,6.22] }} gl={{ alpha: true }}>`.
- `src/components/cube/CubeScene.tsx` — reads `useTheme()` for `canvasClearColor` and the
  `lighting` tokens, then lights, contact shadow, `CubieGrid`, placeholder controls off.
- `src/components/cube/CubieGrid.tsx` — 27 rounded cubies using `cubeCoreColor`/roughness/metalness, 54
  sticker planes with a flat face tint from `stickerPalette` (no glyphs, no project data yet).
- `src/components/CubeFallback.tsx` — "3D view unavailable" notice + link to the list.
- `src/lib/webgl.ts` — `supportsWebGL()` memoised probe, returns boolean, no module-scope DOM access.
- `src/lib/cube/geometry.ts` — `stickerTransform(face,row,col)` → position + quaternion (Step 1 math).
- `src/tests/geometry.test.ts`.
- `src/pages/index.astro` — mount `<PortfolioCube client:only="react" />` in `#cube-root`.
- `src/styles/global.css` — canvas container height (`min(70dvh, 640px)` desktop, `60dvh` mobile),
  `touch-action: none`, transparent background.

**Data / state flow.** Static array of 54 `{face,row,col}` → transforms. No project data yet; this is
intentional so a rendering bug is isolated from the data layer.

**3D interactions.** None interactive. Default camera framing shows F/U/R. No controls, so nothing
can fight later pointer work. Every material and light colour comes from `useTheme()`; the scene compiles
with no hex literal.

**Mobile / fallback.** Below 768 px the canvas is **not** mounted by default (Step 9 adds the opt-in
button); Step 3 shows a static "3D view available on larger screens" note there. If WebGL is missing,
`CubeFallback` shows instead. `prefers-reduced-motion` currently makes no difference (no animation).

**Verification criteria**

1. `npm run build` succeeds **with no `window`/`document`/WebGL errors** during build — proof that
   `client:only` prevented SSR evaluation of three.js. Grep the build log for warnings.
2. Page HTML contains the canvas container but no three.js scene markup; the `three` chunk is a
   separate JS file in `dist/_astro/`.
3. Cube renders at 1280×800 with all 6 faces distinguishable when the camera is manually nudged
   (temporary debug only, removed before commit) — or verify sticker count via React DevTools.
4. Disabling WebGL (`chrome://flags` or blocking the context in devtools) shows `CubeFallback`, and
   the list remains functional.
5. `geometry.test.ts` asserts known transforms: `F11 → [0,0,1.515]`, `U00 → [-1,1.515,-1]`,
   `R22 → [1.515,-1,-1]` (within float tolerance) and normals match face direction.
6. No console errors/warnings on load; canvas resize at 900 px and back does not distort the cube.
7. Switching `setActiveTheme(id)` in a temporary dev button recolours the background, cubies and lights
   together with the DOM (button removed before commit).

**Commit.** `feat(cube): mount client-only three.js canvas with static 3d cube`

---

## Step 4 — Bind projects to stickers (texture atlas, accents, reserved tiles)

**Goal.** Each sticker visibly represents a project: code, accent colour, featured cue. Reserved slots
read as intentional.

**Target files**

- `src/lib/cube/textures.ts` — atlas builder (7×8 cells of 128 px) with
  `drawCell(kind, fill, ink, glyph)`; takes the resolved `ThemeTokens` as an argument (no React, no
  implicit active theme); returns `{ texture, uvFor(stickerIndex) }`; cached, disposed on unmount.
  Before drawing, `await document.fonts.load('600 128px Rubik')` (with a short timeout) and draw glyphs
  at `600` in `'Rubik', system-ui, -apple-system, sans-serif`; centre them with `ctx.measureText()`.
  If loading fails, draw the same fallback stack so the atlas is consistent, never half-swapped.
- `src/lib/cube/uv.ts` (or inside textures) — cell index → `offset/repeat` for the shared geometry.
- `src/components/cube/Sticker.tsx` — memoised mesh: geometry shared, per-sticker material with
  atlas-mapped texture, `stickerEmissive` base from the theme, `featured` ring from the cell art.
- `src/components/cube/CubieGrid.tsx` — consumes `StickerSlot[54]` from `getSlots()`; reads
  `useTheme()` for `stickerReserved`/`borderSubtle` and renders reserved cells, no pointer handlers yet.
- `src/components/cube/CubeScene.tsx` — pass slots and resolved tokens down; keep lights unchanged.

**Data / state flow.** `projects.data.ts → buildSlots(projects, ACTIVE_THEME.tokens) → StickerSlot[54] →
atlas cells (face fill = tokens.stickerPalette[face], ink = tokens.stickerInk[face], glyph in Rubik
600) + meshes`. Memoise slots and atlas with module-level `useMemo`/`useState` initialisers so hot reload
and re-renders do not rebuild textures.

**3D interactions.** None yet; stickers are opaque with alpha-tested rounded corners. The atlas is only
drawn after Rubik is available (or after the timeout), so glyphs never bake the fallback face by
accident. Verify no z-fighting at grazing angles and no pink/magenta textures (sRGB misconfiguration).

**Mobile / fallback.** Atlas is 896×1024 — verify memory is not duplicated per sticker (one texture,
54 UV offsets). On < 768 px the list still stands in; no new mobile behaviour.

**Verification criteria**

1. 54 stickers render, 18–24 with glyphs/category tints, remainder reserved with dots; no duplicated
   glyph, and glyph ink meets contrast per `theming-and-design-system.md` §4.5.
2. Sticker glyphs are crisp at 2× DPR, use Rubik `600`, and are not mirrored on `B`, `L`, `D` faces (a
   classic UV bug — check by orbiting, temporarily enabling controls in dev only).
3. Blocking `/fonts/*` renders all glyphs in the fallback face consistently; no texture is drawn with a
   mix of faces, and no console error appears.
4. Corners/edges show the featured notch; centres do not.
5. `renderer.info.memory.textures` is 1 (plus environment/shadow maps) via a temporary dev log,
   removed before commit.
6. Resize/refresh 10× leaves no WebGL context exhaustion (no "Too many active WebGL contexts").
7. Build/check/lint pass; island chunk size logged and noted in the commit body if > 300 KB gz.

**Commit.** `feat(cube): map project stickers with atlas textures and reserved slots`

---

## Step 5 — Hover states and project tooltip

**Goal.** Pointer feedback that identifies a project without selecting it.

**Target files**

- `src/components/cube/Sticker.tsx` — `onPointerOver` / `onPointerOut` (fine pointers only), emissive
  and scale lerp via `useFrame`, cursor management.
- `src/components/PortfolioCube.tsx` — `hoveredStickerId` React state, tooltip anchor ref.
- `src/components/ProjectTooltip.tsx` — positioned HTML tooltip (index, title, summary, category),
  flips to stay inside the viewport, `aria-hidden` (selection is announced elsewhere).
- `src/lib/pointer.ts` — `isFinePointer()` helper.

**Data / state flow.** Hover is ephemeral React state confined to the island. Reserved and
filtered-out stickers never set it. No URL writes.

**3D interactions.** Emissive from default/featured to `stickerEmissive.hovered` (0.18, capped at 0.3),
scale `1 → 1.035` over 120 ms, sticker under the cursor only. Hovering while orbiting must not leave
a stuck highlight (clear on pointer-down and on leaving the canvas).

**Mobile / fallback.** Hover listeners are not attached when `(pointer: fine)` does not match; touch
gets no tooltip. Tooltip is `pointer-events: none` so it cannot steal drags.

**Verification criteria**

1. Hovering each project sticker shows the matching title, and only one tooltip exists.
2. Tooltip stays within the viewport at the four corners of the cube at 1280 px and 1024 px.
3. Moving the pointer off the canvas and alt-tabbing during hover clears the highlight.
4. No React re-render storm: DevTools "Highlight updates" shows one component updating per hover
   change, not the whole tree (per-frame values live in refs/`useFrame`).
5. Touch emulation shows no tooltip and no sticky highlight.
6. Reduced-motion mode shows the highlight without the scale/lerp.

**Commit.** `feat(cube): add hover highlight and project tooltip for stickers`

---

## Step 6 — Orbit camera and drag-vs-click discrimination

**Goal.** Dragging orbits the cube; dragging never selects. The click path is proven here, even before
the panel exists (temporary console assertion replaced in Step 7).

**Target files**

- `src/components/cube/CameraRig.tsx` — `OrbitControls` with constraints from
  [rubik-interaction.md](./rubik-interaction.md) §1, "Reset view" control, optional intro settle.
- `src/lib/cube/pointer.ts` — pure `createGestureTracker({ thresholdPx, maxTapMs })` with
  `down/move/up/cancel` returning `"tap" | "drag" | "none"`; no DOM types in the classifier itself
  (takes `{x,y,time,pointerId,button}`).
- `src/components/cube/Sticker.tsx` — wire `onPointerDown` to the tracker; stop using R3F `onClick`.
- `src/components/PortfolioCube.tsx` — listen on the canvas wrapper for `pointermove/up/cancel`, call
  `selectSticker(id)` on a tap (Step 6: sets local state only).
- `src/tests/pointer.test.ts` — the drag/tap table below.

**Data / state flow.** Gesture lives in a `useRef`; no state updates during a drag. Tap emits a single
`selectSticker` call. Camera state stays inside R3F/OrbitControls.

**3D interactions.** One-finger/mouse drag orbits with damping; wheel/pinch dollies within clamp;
polar angle limited; no panning. Drag over a sticker still orbits (no `stopPropagation`).

**Mobile / fallback.** `touch-action: none` verified on iOS Safari and Chrome Android emulation (no
pull-to-refresh or back-swipe hijack inside the canvas). Two-finger gesture dollies, never selects.

**Verification criteria** — unit tests must cover:

| Path                                            | Expected                     |
| ----------------------------------------------- | ---------------------------- |
| down → up, same point, 120 ms                   | `tap`                        |
| down → up, 6 px away, 300 ms                    | `tap`                        |
| down → up, 12 px away                           | `drag`                       |
| down → move 40 px → back to origin → up, 400 ms | `drag` (cumulative distance) |
| down → up, same point, 700 ms                   | `none` (long press)          |
| second pointer down mid-gesture                 | current gesture cancelled    |
| right/middle button                             | `none`                       |

Manual:

1. Orbit 360° by dragging; the page does not scroll and no selection/tooltip side effects appear.
2. 20 rapid drags across the cube produce exactly 0 selections (dev-log counter, removed before commit).
3. 20 clean clicks produce exactly 20 selections.
4. "Reset view" and the `R` key return to the default framing; wheel zoom stops at both clamps.
5. Camera cannot go under the cube or straight down the Y axis.

**Commit.** `feat(cube): add orbit controls and separate drag gestures from sticker clicks`

---

## Step 7 — Selection state, detail panel and URL deep links

**Goal.** Clicking a sticker opens its project; the selection is shareable and keyboard-accessible.

**Target files**

- `src/lib/url-state.ts` — `readProjectSlug()`, `writeProjectSlug(slug | null)` via
  `history.replaceState`, `onUrlChange()` for `popstate`, unknown-slug normalisation. No router.
- `src/components/ProjectDetailPanel.tsx` — labelled dialog, focus management, `Esc`, prev/next,
  links, bottom-sheet/docked layout, `aria-live` no; `role="dialog"`, `aria-modal="false"`.
- `src/components/PortfolioCube.tsx` — derive selection from URL, push to stickers, panel mount,
  close handlers, camera nudge when the panel is docked.
- `src/components/cube/Sticker.tsx` — selected visual state (emissive 0.26 capped by the theme
  contract, push-out 0.03).
- `src/components/ProjectList.tsx` — mark the matching row `aria-current="true"` and scroll it into
  view when the cube selects.
- `src/lib/projects/slots.ts` — `getAdjacentProjects` used by the panel (added Step 1, first used here).

**Data / state flow.** URL `?project=` is the single source of truth after mount. `selectProject`
writes the URL then state; `popstate` re-reads it; the panel and sticker highlight are both derived.
Unknown slug → no panel, URL cleaned.

**3D interactions.** Selected sticker brightens and pushes out slightly; clicking empty space closes;
selecting another sticker swaps in place without remounting the panel. Reduced motion: instant states.

**Mobile / fallback.** Panel becomes a bottom sheet ≤ 55dvh with internal scrolling and a close
button; the cube viewport stays visible above it. The cube island is mounted on mobile as a fallback
in this step, so list links open the sheet through the same hydration path; Step 9 later gates the
canvas behind the explicit "View as 3D cube" opt-in.

**Verification criteria**

1. Click sticker → panel opens with the correct project; URL becomes `/?project=<slug>`; direct load of
   that URL opens the same panel on first mount (no flash of closed panel).
2. `Esc`, close button, empty-space click and browser Back all close it and restore focus to the
   trigger.
3. Prev/next cycles dataset order, skipping reserved slots, wrapping at the ends.
4. Loading `?project=not-a-project` shows no panel and rewrites the URL to `/`.
5. Keyboard: list link Enter opens the panel; focus moves into the panel; Tab stays within it; close
   returns focus to the list link.
6. Screen reader (VoiceOver or NVDA) announces the dialog title and the project summary.
7. Dragging still never opens the panel (re-verify the Step 6 table manually).
8. `check`/`lint`/`build` pass; no hydration mismatch warnings after a deep-link load.

**Commit.** `feat(portfolio): open project detail panel from cube selection with url state`

---

## Step 8 — Filtering across cube and list

**Goal.** Category and tech filters that visibly dim non-matching stickers and hide non-matching list
rows, in sync and shareable.

**Target files**

- `src/components/FilterBar.tsx` (replacing the Step 2 static version) — `role="group"` of toggle
  buttons with `aria-pressed`, derived from `deriveTags()`, "All" reset, and the `aria-live="polite"`
  count status shared by both views.
- `src/lib/url-state.ts` — extend with `?filter=category:web` / `?filter=tech:three-js` read/write;
  remove `?project=` when its project no longer matches? **No** — keep both, show the mismatch hint
  (rubik-interaction §7).
- `src/components/cube/Sticker.tsx` — filtered-out state (emissive `0.0` from the theme token, grey
  atlas variant, no hover or selection handler; a pointer-down hit guard keeps taps on dimmed stickers
  from dismissing an open panel).
- `src/components/ProjectList.tsx` + `src/scripts/filter-ui.ts` — filter rows client-side via the
  shared predicate; server-rendered unfiltered list stays the no-JS baseline.
- `src/components/PortfolioCube.tsx` — filter state from the URL, dimming and guarded selection; the
  selected detail panel shows the mismatch hint and clears the filter in place.
- `src/lib/filters.ts`, `src/tests/filters.test.ts`, `src/tests/url-state.test.ts`,
  `src/tests/textures.test.ts` — combined encode/decode, URL filter, mismatch and filtered-atlas
  cases.

**Data / state flow.** `?filter=` → decoded filter → `matchesFilter` → cube sticker state + list rows +
chip pressed states. One predicate, two renderings.

**3D interactions.** Non-matching stickers drop to low emissive and stop responding to hover/click;
matching stickers keep full accent; selection persists with a hint if it no longer matches. No camera
changes on filter.

**Mobile / fallback.** Chips sit above the list and are sticky under the header, with horizontally
scrollable chip rows on narrow screens; filtering the server-rendered list must still work if the cube
island failed to load (the list script is independent of WebGL).

**Verification criteria**

1. Selecting "React" dims all non-React stickers (visually and via reduced click-through — clicking a
   dimmed sticker does nothing) and hides non-matching rows; the count matches.
2. URL reflects the filter; loading it directly reproduces the exact view; `popstate`/URL changes
   resync the chips, list and cube (filter writes use `history.replaceState` per the URL-state rule).
3. Applying a filter with a selected project that no longer matches keeps the panel open and shows the
   "Clear filter" hint.
4. Filtering works with the cube island absent (block WebGL): list still filters.
5. `aria-live` announces the new count once per change, not on every render.
6. Filtering 6× rapidly leaves no stale sticker states and no console warnings.
7. `check`/`lint`/`test`/`build` pass.

**Commit.** `feat(portfolio): filter projects across cube stickers and list view`

---

## Step 9 — Mobile opt-in 3D, reduced motion, resilience and a11y pass

**Goal.** A deliberate small-screen experience, honest failure handling, and verified accessibility —
the last functional commit.

**Target files**

- `src/components/CubeSection.tsx` (or logic in `index.astro`) — < 768 px renders list-first with a
  "View as 3D cube" button that lazy-imports the island on click; "Back to list" restores focus.
- `src/components/PortfolioCube.tsx` — `webglcontextlost/restored` handling, one retry, error
  boundary copy, `prefers-reduced-motion` branch (no intro idle, instant lerps).
- `src/components/CubeFallback.tsx` — final copy + link target.
- `src/lib/useReducedMotion.ts` — media-query hook, SSR-safe (initial `false`, updated on mount).
- `src/components/ProjectDetailPanel.tsx` — motion-reduced transitions, focus trap verified.
- `src/styles/global.css` — mobile spacing, sticky filter bar, bottom-sheet styles, `sr-only` utility.
- `README.md` — setup, scripts, content-editing instructions, local-only commit note.

**Data / state flow.** No new data. Mobile mode is a client decision (breakpoint + user opt-in); the
server still emits the list, so SEO and no-JS behaviour are unchanged.

**3D interactions.** Touch: one-finger orbit, tap select, pinch dolly, no accidental selection
(re-verify Step 6 tap table on a touch device). Context loss shows a recoverable notice.

**Mobile / fallback.** Verify at 360×640, 390×844, 768×1024 and 1440×900: no horizontal scroll, cube
not cropped, sheet scrolls internally, sticky chips do not cover content. Keyboard-only pass on the
whole page. `prefers-reduced-motion` and forced-colors checks.

**Verification criteria**

1. At 360 px the cube is not mounted until the button is pressed; pressing it loads the island and the
   cube is fully usable; "Back to list" restores focus and unmounts the canvas.
2. Rotating a device to landscape keeps the cube within the viewport and the sheet usable.
3. Simulated context loss (devtools "lose context") shows a notice and the list still works; the retry
   button restores the scene once.
4. Reduced motion: no intro spin, no idle movement, instant state changes; nothing becomes unusable.
5. Lighthouse mobile: performance ≥ 90, accessibility ≥ 95, best-practices ≥ 95, SEO ≥ 95 and
   CLS ≤ `0.01` on `/`; the font is still served locally and no third-party request appears.
6. Keyboard-only walkthrough: skip link → heading → chips → list → open panel → `Esc` → back to list.
7. Screen-reader pass announces the dialog and the filter count; canvas is not announced as empty
   interactive content (`aria-hidden`).
8. `check`/`lint`/`test`/`build` pass; no console errors on any device preset.

**Commit.** `feat(a11y): add mobile cube opt-in, reduced motion and webgl resilience`

---

## Step 10 — OPTIONAL: TanStack Query over a static API endpoint

**Start only after explicit approval** — see ADR-002. This step exists so the stack requirement is
addressed with real value rather than ceremony.

**Goal.** A real fetch boundary with zero first-paint cost, ready for a future CMS.

**Target files**

- `src/pages/api/projects.json.ts` — static endpoint returning the validated dataset (build-time).
- `src/lib/projects/query.ts` — `projectsQueryOptions` (`queryKey: ["projects"]`, `staleTime: Infinity`,
  `retry: 1`), `fetchProjects()` with `response.ok` check and a typed parse.
- `src/components/CubeSection.tsx` — `QueryClientProvider` created once (`useState(() => new
QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }))`), `initialData` from
  the serialised dataset, `select` to keep components unchanged.
- `src/lib/projects/index.ts` — async accessor path used by the island only; server-rendered list keeps
  the synchronous import so SEO/no-JS do not depend on a fetch.

**Data / state flow.** Static import seeds Query → cache hit on mount (no spinner, no duplicate
request) → refetch path available if `staleTime` is later reduced for a CMS.

**3D interactions.** None by design; Query must not touch hover/selection/filter state.

**Mobile / fallback.** Failed fetch still renders the seeded data (initialData); if `initialData` were
removed later, `CubeFallback` must gain a loading state.

**Verification criteria**

1. Network tab shows **no** `/api/projects.json` request on first load, yet data is present
   (initialData working).
2. Setting `staleTime: 0` temporarily triggers exactly one refetch on mount, then deduplicated.
3. `query.ts` has no client-only imports; the endpoint output equals `getProjects()` snapshots.
4. Removing the endpoint (simulated 500) still renders the portfolio.
5. Bundle grows by ≤ 15 KB gz (Query is already installed at Step 0).
6. `check`/`lint`/`test`/`build` pass.

**Commit.** `feat(data): introduce tanstack query behind static projects endpoint`

---

## Step 11 — Performance and polish

**Goal.** Ship-quality finish without new features.

**Target files**

- `src/components/cube/CubeScene.tsx` — `frameloop="demand"` with targeted `invalidate()` only during
  intro/lerps, `gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}`,
  `dpr={[1,2]}`, shadow/contact-shadow tuning.
- `src/lib/cube/textures.ts` — atlas resolution/size check; anisotropy cap.
- `src/components/cube/Sticker.tsx` / `CubieGrid.tsx` — confirm memoisation; shared geometries;
  dispose audit (no leaked materials/textures across HMR or mode toggles).
- `src/styles/global.css` — transition timings, focus polish, print stylesheet (list only); confirm the
  Rubik `@font-face`, preload and `font-display: optional` are unchanged.
- `public/fonts/` — keep the single Latin variable WOFF2 and the OFL licence; no extra weights or
  subsets.
- `README.md`, `docs/*` — update any decision that changed during implementation; add screenshots
  placeholder paths.
- `public/` — favicon; optional OG image.

**Data / state flow.** Unchanged.

**3D interactions.** Same interactions, fewer frames: idle scene renders 0 frames; hover renders only
during lerp; orbit renders while damping settles.

**Mobile / fallback.** Re-check the Step 9 matrix after performance changes (demand rendering is the
most likely source of a "frozen" cube on low-end devices).

**Verification criteria**

1. Island JS chunk ≤ 350 KB gzipped, recorded in the commit body with the actual number.
2. Performance panel: ~0 fps while idle, smooth orbit at 60 fps on a mid-range laptop, ≥ 30 fps in
   mobile emulation with 4× CPU throttling.
3. Ten mode switches (desktop cube ↔ mobile list) leak no WebGL contexts or textures
   (`renderer.info` + devtools memory snapshot).
4. Font: one preloaded WOFF2 request, cached on repeat visits, no font-swap CLS, and no duplicate
   weight files in `public/fonts/`.
5. Lighthouse mobile thresholds from Step 9 still met.
6. Final full pass: `check`, `lint`, `test`, `build`, `preview` manual checklist across the three
   device sizes, keyboard, reduced motion, WebGL disabled.
7. `docs/` matches the shipped behaviour (no stale claims).
8. `git log` shows one commit per step, all local, no merge bubbles, no pushes.

**Commit.** `perf(cube): render on demand and tune 3d scene budget`

---

## Review gates

| Gate | When                        | Question                                                                                                |
| ---- | --------------------------- | ------------------------------------------------------------------------------------------------------- |
| G0   | After this plan is approved | Is the stack decision (ADR-001) and Query deferral (ADR-002) accepted?                                  |
| G1   | After Step 3                | Does the Astro↔three.js island work without SSR errors? If not, stop and re-plan before building on it. |
| G2   | After Step 4                | Is the sticker-as-project legible enough, or does the cube need larger stickers/fewer slots?            |
| G3   | After Step 7                | Is drag-vs-click trustworthy in real use?                                                               |
| G4   | Before Step 10              | Is a fetched data source actually happening? If no, skip the step.                                      |
