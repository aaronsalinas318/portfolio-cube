# Architecture

## 1. Product summary

A single-page portfolio. The centrepiece is a 3D Rubik's cube rendered in WebGL. Every one of the
54 stickers is a **slot** that may be bound to a project. A visitor can orbit the cube, hover a
sticker, filter stickers by technology/category, and click a sticker to open a project detail panel.
Everything the cube shows also exists as a plain, server-rendered list, which is the SEO and
accessibility surface and the fallback on small or unsupported devices.

Non-goals for v1 (kept out on purpose, each is an explicitly listed extension):

- Solving / turning individual cube layers (see ADR-003).
- Persisting user state server-side, authentication, CMS admin UI.
- Multiple pages, routing framework, i18n.
- Real-time data fetching from a third-party API (see ADR-002).

## 2. Target structure

```
/
├── astro.config.mjs          # react() integration, site metadata
├── eslint.config.js          # flat config: TS + Astro + React hooks
├── tsconfig.json             # strict, path alias `@/*` -> `src/*`
├── package.json
├── docs/                     # this folder
├── public/                   # favicon, og image, fonts (Rubik WOFF2 + OFL licence)
└── src/
    ├── pages/
    │   └── index.astro               # static HTML shell + list + cube island
    ├── layouts/
    │   └── BaseLayout.astro          # <head>, Rubik preload, global CSS, skip link
    ├── styles/
    │   └── global.css                # Rubik @font-face, type/space, theme CSS variables
    ├── theme/                        # typed, pluggable colour contract (see theming doc)
    │   ├── types.ts                  # Theme, ThemeTokens, palette + lighting types
    │   ├── themes/
    │   │   └── editorial-obsidian-gold.ts  # default palette; the only place with hex values
    │   ├── registry.ts               # themes map, DEFAULT_THEME_ID, ACTIVE_THEME
    │   ├── css.ts                    # theme -> CSS custom properties / SSR style text
    │   ├── store.ts                  # active theme id + subscriptions (runtime switching)
    │   ├── ThemeProvider.tsx         # useSyncExternalStore bridge + useTheme()
    │   └── index.ts                  # React-facing barrel
    ├── components/
    │   ├── PortfolioCube.tsx         # island root: WebGL guard, state, composition
    │   ├── cube/
    │   │   ├── CubeScene.tsx         # <Canvas> contents: lights, controls, cube
    │   │   ├── CubieGrid.tsx         # 27 cubie bodies + 54 sticker meshes
    │   │   ├── Sticker.tsx           # single sticker mesh, memoised, hover/active state
    │   │   └── CameraRig.tsx         # orbit constraints, "focus face" transitions
    │   ├── ProjectDetailPanel.tsx    # accessible aside/dialog for the selected project
    │   ├── ProjectTooltip.tsx        # aria-hidden, viewport-clamped hover tooltip
    │   ├── ProjectList.tsx           # the accessible, filterable, server-rendered list
    │   ├── FilterBar.tsx             # category/tech chips, shared by cube & list
    │   ├── CubeSkeleton.tsx          # isometric cube placeholder while WebGL and atlas load
    │   └── CubeFallback.tsx          # WebGL unsupported / error state
    ├── lib/
    │   ├── projects/
    │   │   ├── types.ts              # Project, StickerSlot, CubeFace, ...
    │   │   ├── projects.data.ts      # the dataset (single source of truth)
    │   │   ├── slots.ts              # slot <-> project mapping, validation
    │   │   └── query.ts              # TanStack Query options (Step 10 only)
    │   ├── cube/
    │   │   ├── geometry.ts           # face/row/col -> position + quaternion
    │   │   ├── textures.ts           # canvas glyph textures per sticker, cached
    │   │   └── pointer.ts            # drag-vs-click classifier (pure, unit tested)
    │   ├── filters.ts                # pure filter predicates + URL <-> state helpers
    │   ├── pointer.ts                # isFinePointer() media-query helper
    │   ├── motion.ts                 # prefersReducedMotion() media-query helper
    │   ├── webgl.ts                  # supportsWebGL() probe, no side effects
    │   └── url-state.ts              # read/write ?project= & ?filter= via history API
    └── tests/                        # Vitest unit tests for pure lib modules
```

Rationale for the split: `lib/` holds all pure, framework-free logic (geometry, slot mapping, drag
classification, filtering). React components only render and wire events. This is what makes the
project testable without a browser or a WebGL context.

`theme/` is foundational data, not UI: it has no React imports except the opt-in provider, its tokens are
plain objects, and the SSR layout serialises them into CSS variables with `themeToCssText()`. Pure
`lib/` modules receive a `ThemeTokens` argument (`buildSlots`, `textures`) instead of importing the
active theme, so they stay deterministic and Node-testable. The full contract and the "add a palette"
recipe live in [theming-and-design-system.md](./theming-and-design-system.md).

## 3. Rendering strategy (Astro)

```
GET /  ──►  Astro (static build)
            ├── BaseLayout: tokens, meta, skip link
            ├── <ProjectList>            server-rendered, real HTML, always present
            └── <PortfolioCube client:only="react" />
                           │
                           └── browser only: WebGL guard → Canvas → 81 meshes
```

- **The page is statically generated.** No SSR adapter is needed.
- **The theme is SSR-serialised.** `BaseLayout` injects `themeToCssText(ACTIVE_THEME)` into `<head>`, so
  the DOM is fully coloured before hydration and without JavaScript. Runtime theme changes only rewrite
  `:root` variables; the static HTML remains the no-JS baseline.
- **Rubik is self-hosted and preloaded.** One variable Latin WOFF2 lives in `public/fonts/`; `BaseLayout`
  preloads it with `crossorigin`, and `global.css` declares it with `font-display: optional`. No
  third-party font request, no FOUT and no font-swap CLS; the fallback stack renders if the font is not
  ready. Canvas glyphs wait for `document.fonts.load` before the atlas is drawn (Step 4).
- **`client:only="react"` for the cube island.** Three.js and R3F touch `window`, `document` and
  `WebGLRenderingContext` at import/evaluation time; `client:only` guarantees the module graph never
  executes during the build. It also produces a separate client chunk, so the three.js payload is
  not part of the initial document and is not shipped to visitors who never load it.
- **`ProjectList` is plain Astro/React server output**, not an island, so it costs no client JS and
  is indexable. The detail panel and filter bar are part of the cube island only if they need
  interactivity; filtering also works in the list through progressive enhancement (Step 8 decides
  whether the list gets its own tiny island or URL-driven server state).
- **No `window` at module scope anywhere** outside the `client:only` island and event handlers.
- **WebGL probe runs before mounting the canvas** (`lib/webgl.ts`): create a throwaway
  `canvas.getContext("webgl2") || getContext("webgl")`, dispose it, cache the boolean. If false,
  render `CubeFallback` and keep the list as the primary experience.
- **Error boundary** around the canvas: a WebGL context loss or a render throw falls back to the list
  with a short notice, never a blank page.

## 4. State ownership

Deliberately one small store, not a state library.

| State               | Owner                                    | Shape                                             | Notes                                                                          |
| ------------------- | ---------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------ |
| Dataset             | Build time                               | `Project[]` imported from `projects.data.ts`      | Read-only, typed, no fetching in v1.                                           |
| Slot mapping        | Build time                               | `StickerSlot[]` (54 entries, `projectId \| null`) | Derived + validated once; memoised.                                            |
| Active theme        | `src/theme/store.ts` + SSR constant      | `ThemeId` (default `scandinavian`)                | Drives CSS variables and 3D materials/lights; no per-component colour state.   |
| `hoveredStickerId`  | `PortfolioCube` (React state)            | `string \| null`                                  | Drives emissive highlight + cursor + tooltip. Never persisted.                 |
| `selectedProjectId` | `PortfolioCube` + URL `?project=`        | `string \| null`                                  | Source of truth after mount is the URL, read on mount. Opens the detail panel. |
| Route               | Astro pages (`/`, `/projects`, `/about`) | Static paths                                      | Shared navbar active state is derived from `Astro.url.pathname`.               |
| Drag gesture        | `useRef` inside the pointer handler      | `{x, y, t, pointerId} \| null`                    | Never React state — mutating it must not re-render the scene.                  |
| Camera orbit        | drei `OrbitControls` / R3F state         | —                                                 | Not lifted into React state; read only when animating to a face.               |

URL state is written with `history.replaceState` (no scroll jump, no router). `popstate` is handled so
back/forward restore selection and filtering. Astro reads the URL only **after hydration**, so the
static HTML never needs query parameters to be correct.

Why URL-first: it makes any project shareable (`/?project=atlas-engine`) and keeps the detail panel,
filter chips and cube highlights derived from one source instead of three parallel booleans.

## 5. Data flow

```
ACTIVE_THEME ──► themeToCssText() ──► <style> in <head> ──► CSS variables (DOM)
      │
      └── tokens ──► buildSlots(projects, tokens) ──► StickerSlot[54]
                          ▲                          │
                          │                          ├──► CubieGrid (position, face fill, glyph)
projects.data.ts ──validate──┘                       ├──► ProjectList (server, grouped by category)
                                                     └──► FilterBar (derived tag set)

projects.data.ts ──(Step 10, optional)──► /api/projects.json ──► TanStack Query
                                                     └── initialData seeded from static import
```

Selection flow:

```
pointerup on sticker
   └─► classifier says "click" (not drag)
        └─► selectProject(id) ──► replaceState(?project=id)
              ├─► detail panel opens, focus moved into panel
              ├─► selected sticker: brighter emissive + slight push-out
              └─► list row highlighted (aria-current) + scrolled into view
```

## 6. Performance budget

- three.js + R3F + drei is the heavy part. Target for the island chunk: **≤ 350 KB gzipped**.
  drei is tree-shaken; only `OrbitControls` (or a hand-rolled control), `RoundedBox`/`Environment`
  equivalents and small helpers are imported. No `@react-three/postprocessing` in v1.
- Geometry: 27 cubie bodies + 54 sticker planes = 81 meshes, ~4 draw calls per sticker material.
  Shared `BoxGeometry` and `PlaneGeometry` instances; one material per visual state family.
- Sticker glyphs are drawn into a **single cached `CanvasTexture` atlas** at mount
  (7×8 cells of 128×128 px), not one texture per sticker and never one `Text` component per sticker.
  The finished atlas PNG is persisted in Cache Storage and reused on reload while its theme and
  dataset signature match.
- A production service worker keeps the `/_astro/`, font, logo and project image responses in
  Cache Storage after the first visit; page navigations stay network-first with a cached fallback.
- `dpr={[1, 2]}` clamp, `frameloop="demand"` while idle (re-render only on interaction/resize) with
  a short `invalidate()` loop during intro animation.
- `prefers-reduced-motion` disables intro rotation, idle bobbing and panel transitions.
- Fonts: one preloaded Rubik variable WOFF2 (Latin subset) replaces every per-weight request; there is
  no Google Fonts or Fontsource payload. Font loading must not contribute measurable CLS.
- The list and all text render with JS disabled.

## 7. Accessibility

- The cube canvas is `aria-hidden="true"`; it is a presentation of the list, not the only route to
  content. Every project is reachable as a real `<a href="/?project=slug">` in the list.
- Keyboard: the list is fully keyboard operable (tab + enter). The cube adds `Tab` focus per sticker
  only if it does not create 54 tab stops — decision in Step 7: stickers are **not** in the tab order;
  instead the list is the keyboard path. Filter chips and the detail panel are focusable.
- Detail panel: `role="dialog"` with `aria-modal="false"` (non-blocking side panel), labelled by the
  project title, `Esc` closes, focus is moved in on open and restored to the originating control on
  close.
- Filter state changes announce a count via `aria-live="polite"` ("6 projects match React").
- Colour is never the only signal: filtered-out stickers drop to low emissive **and** the list hides
  non-matching rows; the active filter is stated in text.
- Contrast: sticker ink is the theme's `stickerInk` for its face fill (≥ 4.5:1); list text meets WCAG AA
  under the active theme. Values and checks: [theming-and-design-system.md](./theming-and-design-system.md)
  §4 and §7.

## 8. Mobile and no-WebGL strategy

Every viewport mounts the full-screen cube home beneath the shared navbar; `/projects` and `/about`
are static server-rendered pages:

| Condition                        | Default experience                                                                                                                       |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| ≥ 1024px, WebGL OK               | Full-screen cube with a docked 420px detail panel on the right when a sticker is selected.                                               |
| < 1024px, WebGL OK               | Full-screen cube with the detail panel as a bottom sheet and body scroll lock.                                                           |
| WebGL unavailable / context lost | Inline fallback notice in the cube stage, with a recoverable reload action for a lost context.                                           |
| `prefers-reduced-motion`         | Cube renders statically, no intro spin, no idle motion; interactions remain.                                                             |
| Slow connection / large screen   | `client:only` avoids server-rendering WebGL; an SSR isometric cube skeleton covers hydration and stays until the sticker atlas is ready. |

## 9. Security and robustness

- All project content is typed and local; if a remote source is added (Step 10), it is HTML-escaped
  by React by default and links are validated to `http(s):` schemes before rendering.
- No `dangerouslySetInnerHTML`, no `eval`, no unbounded `dangerouslyAllowSVG`.
- Guard against duplicate slot assignments and unknown project ids at build time (`slots.ts` throws
  in dev/build, warns in production), so a data typo cannot silently render an empty face.
