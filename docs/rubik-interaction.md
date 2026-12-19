# Rubik Interaction Specification

This document is the contract between the 3D layer and the rest of the app. Implementations must
match it; if a decision changes, this file is updated in the same commit.

## 1. Camera model

- Perspective camera, `fov: 38`, positioned at `(4.6, 3.92, 6.22)` looking at the cube centre
  `(0, 0, 0)` (the `(3.4, 2.9, 4.6)` viewing direction scaled to distance ~8.67). Cube fills ~79% of
  the viewport height at desktop widths, never cropped.
- Cube is static at the origin. **The camera orbits, the cube does not move** (ADR-003), so world
  positions used for raycasting are constant.
- Controls (`OrbitControls`):
  - `enablePan = false`
  - `enableZoom = true`, `minDistance = 5.2`, `maxDistance = 9.5`
  - `minPolarAngle = 0.55 rad`, `maxPolarAngle = 2.25 rad` — prevents flipping under the cube and
    looking straight down the Y axis (a degenerate top view where stickers overlap)
  - `rotateSpeed = 0.55`, `enableDamping = true`, `dampingFactor = 0.07`
  - `touch.ONE = TOUCH.ROTATE`, `touch.TWO = TOUCH.DOLLY_ROTATE`
- Default framing shows three faces (`F`, `U`, `R` by convention), so the visitor immediately sees the
  cube is 3D without rotating anything.
- Reset: a "Reset view" control (also the `R` key when the canvas is focused) lerps back to default
  framing over 500 ms, then stops.
- Idle motion: none by default. The intro is a single 900 ms ease-out settle from
  `defaultAngleZ + 0.35 rad` and `distance 9.3 → 8.67`. Disabled under `prefers-reduced-motion`.

## 2. Scene composition

- Background: the canvas wrapper paints `canvasClearColor` (default `--color-bg-primary` `#0B0C0E`) with
  the CSS radial vignette from `--color-bg-surface` → `--color-bg-primary` behind it; the renderer keeps
  `alpha: true` (see `theming-and-design-system.md` §4.3–§4.4). A soft key light, a fill light and a
  low ambient light, plus a subtle contact shadow plane far below the cube (or `ContactShadows` if it
  stays under ~8 KB of code and is stable on mobile — decided in Step 3).
- 27 cubie bodies: rounded boxes, size `0.94`, corner radius `0.06`, gap `0.06` between cubies
  (so `1 - 0.94` visually separates them), obsidian plastic from `cubeCoreColor`
  (`--color-bg-surface` `#14161A`, `cubeCoreRoughness 0.55`, `cubeCoreMetalness 0.12`).
- Lighting uses the warm key, muted fill and gold rim in `tokens.lighting`; no bloom or postprocessing in
  v1. All colours come from `useTheme()`, never a literal.
- 54 stickers: planes `0.84 × 0.84` with rounded-corner alpha mask, placed at `±1.515` along each
  face normal (`0.015` beyond the cube's `1.5` envelope and `0.045` clear of the `1.47` cubie
  surface) to avoid z-fighting. Rounded corners are part of the texture, not geometry, so all
  stickers share one geometry.
- Sticker material: `MeshStandardMaterial` with `map` (atlas cell), `emissive` (state tint from
  `stickerHoverRim`/`stickerSelectedRim`), `emissiveIntensity` from `stickerEmissive` (capped at `0.3`),
  `stickerRoughness 0.62`, `stickerMetalness 0`, `stickerEnvMapIntensity 0.35`. One material instance per
  sticker (needed for independent emissive), disposed on unmount. Each material carries the sticker's
  atlas cell UV transform, so all meshes share one plane geometry and one texture.
- Draw order is stable; no transparency sorting issues because stickers are opaque with alpha-tested
  texture, not blended. Transparent sticker overlays are avoided.

## 3. Sticker texture atlas

- Built once at island mount into a single `<canvas>` of 7 columns × 8 rows × 128 px = `896 × 1024`.
- Cell content: face fill from `tokens.stickerPalette[face]` and a two-digit glyph whose ink is
  `tokens.stickerInk[face]`. Stickers carry no gold ring or corner notch, so every face reads as a
  clean Rubik's cube face. Glyph ink must meet ≥ 4.5:1 against its fill
  (`theming-and-design-system.md` §4.5).
- Centre stickers on faces `F`, `U`, `R` and `B` carry face-level tech marks (React, Linux, Rust
  and Nest from `public/logos/*.webp`) on a `bgPrimary` plate with a subtle `borderSubtle` stroke,
  whether or not a project is bound to the slot. Faces `D` and `L` keep their numbered project glyph,
  or stay blank when reserved. A missing or undecodable logo falls back to the glyph or blank face
  without aborting atlas construction.
- Glyph typeface: **Rubik 600**. Before the first draw, `await document.fonts.load('600 128px Rubik')`
  (short timeout); draw at 56 px with weight 600 in
  `'Rubik', system-ui, -apple-system, sans-serif`, centre with `ctx.measureText()`, and use the same
  stack on timeout so the atlas never mixes faces. The canvas has a fixed CSS size, so a late font
  cannot shift layout.
- Reserved cells: face fill from `tokens.stickerPalette[face]`, blank (no glyph, border or dot),
  except the `F`, `U`, `R` and `B` centre face marks, so the cube still looks like a solved Rubik's
  cube even where no project exists.
- Each bound project also has a grey filtered atlas variant (`stickerReserved` fill, `textSecondary`
  glyph, `stickerFilteredAccent` inset ring, dimmed logo when present).
- Cached by `category|glyph|edgeType` for bound default cells, `reserved|face` for blank reserved
  cells, `reserved|face|logo` for centre face marks, and the same key plus `|filtered` for filtered
  variants; at most 54 cells written, one texture upload (`texture.needsUpdate = true` once). Never
  one `CanvasTexture` per sticker.
- Implementation notes: `CanvasTexture` with `colorSpace = SRGBColorSpace`, `anisotropy` set from
  `gl.capabilities.getMaxAnisotropy()` capped at 4, `generateMipmaps = true`.

## 4. Pointer pipeline (drag vs click)

The hard requirement: dragging to orbit must never open a project. R3F's `onClick` fires on pointer-up
over the same object and does not reliably encode a movement threshold across browsers, and
`OrbitControls` consumes pointer events on its own canvas listener. Therefore we implement the
classification explicitly and treat R3F events as _hit-testing_ only.

**Per pointer, captured in a `useRef` (mutable, no re-render):**

```
{ pointerId, x0, y0, lastX, lastY, t0, moved, targetStickerId }
```

**Algorithm (`lib/cube/pointer.ts`, pure and unit-tested):**

```
onPointerDown(stickerId, e):
    gesture = { pointerId: e.pointerId, x0: e.clientX, y0: e.clientY,
                lastX: x0, lastY: y0, t0: now(), moved: false,
                targetStickerId: stickerId }
    # do NOT capture the pointer / do NOT stopPropagation:
    # OrbitControls must still receive the drag.

onPointerMove(e)  [on the canvas, not per sticker]:
    if gesture && e.pointerId === gesture.pointerId:
        dx = e.clientX - gesture.lastX;  dy = e.clientY - gesture.lastY
        gesture.accumulated += hypot(dx, dy)
        gesture.lastX = e.clientX;       gesture.lastY = e.clientY
        if gesture.accumulated > DRAG_THRESHOLD_PX (8):
            gesture.moved = true

onPointerUp(e):
    g = gesture; gesture = null
    if !g || e.pointerId !== g.pointerId: return
    isTap = !g.moved
            && distance(x0,y0 → e.clientX,e.clientY) <= 8
            && (now() - g.t0) <= 500ms
            && e.button === 0            # primary only; ignore right/middle
    if isTap: selectProject(g.targetStickerId)
```

Rules and edge cases:

- **Threshold 8 CSS px**, cumulative, not just start-to-end — slow dragging that returns near the
  origin is still a drag. Verified by a unit test with a synthetic path.
- **Time cap 500 ms** prevents "press, think, release" from selecting a sticker that the visitor was
  only inspecting (and gives OrbitControls time to claim the gesture).
- **`touch-action: none`** on the canvas wrapper so the browser does not steal horizontal drags for
  back-navigation on mobile. Pinch-zoom remains available on the page outside the canvas.
- **Pointer capture is not taken** on stickers, so OrbitControls keeps receiving `pointermove`.
- Multi-touch: only the first pointer participates in selection; a second pointer cancels any pending
  gesture (`pointerdown` with a different id while a gesture exists → clear gesture).
- `pointercancel` and `blur` clear the gesture.
- Right-click / middle-click never select; context menu is left to the browser.
- Hover (`onPointerOver` / `onPointerOut`) only runs for fine pointers
  (`matchMedia("(pointer: fine)")`), so touch devices do not get sticky hover states. Hover state
  clears on pointer-down, leaving the canvas and window blur.
- Cursor becomes `pointer` over a bound sticker, `grabbing` while orbiting, `default` elsewhere.

## 5. Visual states

State precedence for a sticker: **selected > hovered > filtered-out > featured/reserved > default.**

| State                  | Emissive (tint from `stickerEmissive`/rim tokens)              | Other                                                                           |
| ---------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Default (bound)        | `0.05`                                                         | face fill from the atlas, rounded corners                                       |
| Featured (corner/edge) | `0.09`                                                         | face fill with no ring or notch                                                 |
| Hovered                | `0.18`, lerp over 120 ms                                       | scale `1.035`, cursor `pointer`, tooltip with title + index                     |
| Selected               | `0.26`, lerp over 160 ms, slight `+0.03` push-out along normal | gold ring at full opacity; list row `aria-current="true"`                       |
| Filtered out           | `0.0`, face fill desaturated (atlas variant)                   | non-interactive (no hover, no click), pointer cursor stays `grabbing`/`default` |
| Reserved               | `0.0`                                                          | face fill, blank, never interactive                                             |

Emissive stays at or below `0.3`: above that, ACES tone mapping pushes gold toward white and the
dark glyph ink loses contrast. Full state colours and DOM counterparts live in
`theming-and-design-system.md` §8.

- Transitions use per-frame lerp in `useFrame` for emissive/scale (cheap, no re-render), **not** React
  state changes per frame. React state only changes on discrete events (hover in/out, selection).
- Hover tooltip is HTML (fixed-position over the canvas) fed by the hovered sticker's data, not a
  three.js text object — sharper text, localised copy, free accessibility. It shows the sticker's
  index, title, summary and category, is `aria-hidden` (selection is announced elsewhere), uses
  `pointer-events: none` so it never steals drags, and flips/clamps to stay inside the viewport.
- Reduced motion: emissive changes snap (no lerp), no scale, no push-out, no camera idle.

## 6. Selection and detail panel

- Clicking a bound sticker (or a list row) sets `?project=<slug>` via `history.replaceState` and opens
  the panel.
- Panel is a right-side `aside` on ≥ 1024 px (max width 420 px, cube re-frames slightly left via camera
  offset lerp) and a bottom sheet on smaller screens (max-height 55dvh, drag-handle affordance, body
  scroll locked only while the sheet is open).
- Contents: index + title, summary, year, category chip, tech chips, description paragraphs, primary
  link, repo link, "Next / Previous project" navigation across the dataset, close button.
- `Esc` closes; clicking empty space in the scene closes; selecting another sticker swaps content in
  place (no close/reopen flicker). Focus moves into the panel on open and returns to the trigger on
  close (list link or previously focused element).
- Deep link: loading `/?project=slug` mounts the cube with that sticker already selected and the panel
  open; if the slug is unknown, the panel does not open and the URL is normalised (no 404 — it is a
  filter, not a route).
- Previous/Next follow dataset order (`U→D→F→B→R→L`, row-major), skipping reserved slots.

## 7. Filtering

- Filter dimensions: **category** (single select) and **tech** (single select) in v1, mutually
  exclusive to keep the mental model simple; both are encoded as `?filter=category:web` /
  `?filter=tech:three-js`.
- Chips live above the cube (below the heading) and also above the list on mobile.
- Applying a filter: non-matching stickers get the "filtered out" state (still rendered, so the cube
  keeps its silhouette), matching stickers keep full accent; reserved stickers keep their face fill
  and stay non-interactive.
- Filtering while a project is selected: if the selected project stops matching, the selection remains
  open but the panel shows a "does not match the active filter" hint with a "Clear filter" action.
  (Alternative — auto-closing — was rejected as jarring and it would silently discard a shareable URL.)
- The list filters with the same predicate (`lib/filters.ts`) so the two views never disagree; the
  single count announcement lives in the shared filter bar's `aria-live="polite"` status and updates
  only when the count changes, so it still works without WebGL.
- "All" chip clears the filter and the query parameter.
- Below 768 px the filter bar sticks to the top of the viewport with horizontally scrollable chip rows
  so it stays compact while browsing the list.

## 8. Mobile, keyboard, fallback

- **< 1024 px:** the cube fills the viewport beneath the shared navbar. One-finger drag orbits, tap
  selects, and the detail panel opens as a bottom sheet with internal scrolling and body scroll lock.
  Selection, close and focus restoration match the desktop panel.
- **No hover-capable pointer:** hover states are disabled; selected state and tap feedback carry the
  interaction.
- **Keyboard:** stickers are intentionally not 54 tab stops (ADR/architecture §7). The list is the
  keyboard path; focusing a list item scrolls/rings the matching sticker if the cube is mounted.
  Panel is a labelled `dialog` with `Esc`; chips are real buttons in a `role="group"` with
  `aria-pressed`.
- **No WebGL:** `CubeFallback` renders an inline explanation plus the list. No retry loop.
- **Context loss:** listen for `webglcontextlost`, pause rendering, show a "Reload 3D view" button;
  the list stays usable. A restoration attempt is made once automatically.
- **Reduced motion:** intro and idle animations off, lerp durations set to 0, panel transitions
  replaced by instant show/hide.

## 9. Explicit non-goals / extension path for layer turns

Not built in v1. If we later add real turns:

1. Model 26 cubies with `{ position: [x,y,z], stickers: Record<face, StickerId> }`; slot ids travel
   with cubies, so project mapping survives any scramble.
2. Drag detection needs a second mode: a drag starting on a sticker with `Shift`/right-drag turns the
   layer under it instead of orbiting; plain drag still orbits.
3. Quarter-turn animator: 240 ms eased rotation of a 9-cubie group around an axis, then snap and
   re-index positions.
4. Solved-state detection and a "scramble/solve" control; the intro flourish can then be a real solve.
5. Budget impact: roughly +200–300 lines of state math and a new set of tests; the interaction doc,
   pointer classifier and camera constraints all need revision.

This is why it is a separate, later decision rather than a hidden part of Step 6.
