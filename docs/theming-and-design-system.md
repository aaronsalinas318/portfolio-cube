# Theming and Design System — Scandinavian Calm

The shipped default is **Scandinavian Calm**: a light, neutral Nordic surface with near-black ink,
restrained hairlines and a single muted teal accent. The original **Editorial Obsidian & Gold** dark
preset remains registered and is used below as the reference example for the contract. Colour does
two jobs at once: it makes the 54-sticker cube readable, and it keeps the surrounding interface quiet
enough for project content to lead.

This document is the **single source of truth for colour and typography**. Every visible colour in the
app, in the DOM and in the Three.js scene, is resolved from one typed theme object; every piece of text
uses the Rubik family (§9). There are no colour literals in components, CSS rules or mesh props. A
palette swap is a data change, not a refactor.

The default theme is **`scandinavian`** (`src/theme/themes/scandinavian.ts`); the theme contract
supports any palette, light or dark, without touching rendering code. shadcn/ui semantic tokens in
`global.css` are mapped onto the active theme variables, so Tailwind utilities and components follow
the same palette.

---

## 1. Principles

1. **One theme object drives both renderers.** The DOM consumes CSS custom properties; Three.js reads
   the same resolved tokens through `useTheme()`. Both are emitted from the same object, so they cannot
   drift.
2. **Colour is data, not code.** Themes live in `src/theme/themes/*.ts`. Components and pure builders
   receive tokens; they never own a hex value.
3. **SSR first.** The active theme's variables are serialised into the document during the static build.
   The page is fully styled with JavaScript disabled and never flashes an unstyled palette.
4. **Runtime switching is additive.** A theme id is held in a small external store. Switching themes
   re-applies CSS variables to `:root` and re-renders `useTheme()` consumers in the canvas, without a
   reload, provider nesting at page level or FOUC.
5. **State is never colour alone.** Every interactive state also changes shape, opacity, a label or an
   `aria-*` attribute.

---

## 2. Theme architecture

```
src/theme/
├── types.ts                                   # Theme, ThemeTokens, StickerFace, palette types
├── themes/
│   └── editorial-obsidian-gold.ts             # the default palette (this file owns hex values)
├── registry.ts                                # themes map, DEFAULT_THEME_ID, ACTIVE_THEME, getTheme()
├── css.ts                                     # themeToCssVariables(), themeToCssText(), applyThemeToElement()
├── store.ts                                   # getActiveTheme(), setActiveTheme(), subscribeToTheme()
├── ThemeProvider.tsx                          # provider + useTheme() (React entry)
└── index.ts                                   # public barrel for components
```

Import rules keep the dependency graph honest:

| Consumer                                   | Imports                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Astro layout (`BaseLayout.astro`)          | `@/theme/css` + `@/theme/registry` (no React)                                               |
| React components, islands                  | `@/theme` (`useTheme`, `ThemeProvider`, types)                                              |
| Pure logic (`src/lib/**`, including tests) | `import type` from `@/theme/types` only, and receives tokens/palettes as function arguments |
| `src/theme/themes/*`                       | `@/theme/types` only                                                                        |

Pure modules never import `@/theme` (the barrel pulls in React) and never read the active theme
implicitly. A map from face to colour is passed in as `ThemeTokens`. That keeps `lib/` testable in a
plain Node process and makes theme previews trivial.

### Flow

```
Default theme (data)                       Runtime theme switch
        │                                          │
        ▼                                          ▼
themeToCssText(ACTIVE_THEME)                setActiveTheme(id)
        │                                          │
        ▼                                          ├──► store notifies
<style> in <head> (SSR, no JS needed)               ├──► CSS vars rewritten on :root (DOM updates)
        │                                          └──► useTheme() consumers re-render (materials, lights)
        ▼
global.css and components consume var(--color-*)
```

---

## 3. The theme contract

```ts
// src/theme/types.ts
export const STICKER_FACES = ['F', 'R', 'L', 'U', 'D', 'B'] as const;
export type StickerFace = (typeof STICKER_FACES)[number];
export type ThemeColor = `#${string}`;
export type StickerPalette = Readonly<Record<StickerFace, ThemeColor>>;

export interface LightingTokens {
  ambientSky: ThemeColor;
  ambientGround: ThemeColor;
  ambientIntensity: number;
  keyColor: ThemeColor;
  keyIntensity: number;
  fillColor: ThemeColor;
  fillIntensity: number;
  rimColor: ThemeColor;
  rimIntensity: number;
}

export interface StickerEmissiveTokens {
  default: number;
  featured: number;
  hovered: number;
  selected: number;
  filtered: number;
  reserved: number;
}

export interface ThemeTokens {
  // DOM semantic roles
  bgPrimary: ThemeColor;
  bgSurface: ThemeColor;
  bgSurfaceRaised: ThemeColor;
  borderSubtle: ThemeColor;
  borderStrong: ThemeColor;
  textPrimary: ThemeColor;
  textSecondary: ThemeColor;
  accentPrimary: ThemeColor;
  accentSecondary: ThemeColor;
  onAccent: ThemeColor;
  accentSoft: ThemeColor;
  accentSecondarySoft: ThemeColor;

  // 3D scene and cube roles
  canvasClearColor: ThemeColor;
  cubeCoreColor: ThemeColor;
  cubeCoreRoughness: number;
  cubeCoreMetalness: number;
  stickerHoverRim: ThemeColor;
  stickerSelectedRim: ThemeColor;
  stickerFilteredAccent: ThemeColor;
  stickerReserved: ThemeColor;
  stickerRoughness: number;
  stickerMetalness: number;
  stickerEnvMapIntensity: number;
  stickerEmissive: StickerEmissiveTokens;
  stickerPalette: StickerPalette;
  stickerInk: StickerPalette;
  lighting: LightingTokens;
}

export interface Theme {
  id: string;
  name: string;
  colorScheme: 'dark' | 'light';
  tokens: ThemeTokens;
}
```

`stickerPalette` and `stickerInk` are keyed by the six face letters, so a missing or misspelled face is
a TypeScript error rather than a silently black tile. `stickerInk` is the contrast-checked glyph colour
for each face fill and removes the last hand-picked colour from the texture atlas.

The six keys are the same faces as `CubeFace` in `src/lib/projects/types.ts`; Step 1 adds a test that
the two unions agree. The declaration order in `STICKER_FACES` is for readability only, not slot order
(which stays `U, D, F, B, R, L`).

### Registry and active theme

```ts
// src/theme/registry.ts
export const themes = {
  editorialObsidianGold,
  scandinavian,
} as const satisfies Record<string, Theme>;

export type ThemeId = keyof typeof themes;
export const DEFAULT_THEME_ID = 'scandinavian' satisfies ThemeId;
export const ACTIVE_THEME = themes[DEFAULT_THEME_ID];
export function getTheme(id: ThemeId): Theme;
```

- `ACTIVE_THEME` is the build-time default used by the SSR style block.
- `DEFAULT_THEME_ID` is the initial value of the runtime store.
- Swapping the shipped palette = change `DEFAULT_THEME_ID` (one line) after registering the new theme.

---

## 4. Editorial Obsidian & Gold values

### 4.1 Semantic UI tokens

These seven roles are the contract; their values are exact.

| Token (TS)        | CSS variable               | Hex       | Role                                                       |
| ----------------- | -------------------------- | --------- | ---------------------------------------------------------- |
| `bgPrimary`       | `--color-bg-primary`       | `#0B0C0E` | Page background, vignette centre, fallback canvas tone     |
| `bgSurface`       | `--color-bg-surface`       | `#14161A` | Panels, cards, filter bar, chips at rest                   |
| `borderSubtle`    | `--color-border-subtle`    | `#252932` | Hairlines, dividers, cube gaps, inset borders              |
| `textPrimary`     | `--color-text-primary`     | `#FBF3DA` | Headings, body copy, glyph ink on dark fills               |
| `textSecondary`   | `--color-text-secondary`   | `#A3A8B4` | Metadata, helper copy, secondary labels                    |
| `accentPrimary`   | `--color-accent-primary`   | `#D7B25E` | Focus, hover, selection, the only “active” signal          |
| `accentSecondary` | `--color-accent-secondary` | `#A83241` | Filter state, secondary tags, error rules, never body text |

### 4.2 Supporting UI tokens

These are authored in the theme file (not computed at runtime) so a designer can tune them per palette.

| Token (TS)            | CSS variable                    | Hex         | Role                                                   |
| --------------------- | ------------------------------- | ----------- | ------------------------------------------------------ |
| `bgSurfaceRaised`     | `--color-bg-surface-raised`     | `#1B1D20`   | Hovered card, tooltip, sheet handle                    |
| `borderStrong`        | `--color-border-strong`         | `#6C6044`   | Selected sticker ring, focused card border             |
| `onAccent`            | `--color-on-accent`             | `#0B0C0E`   | Ink on gold/cream fills                                |
| `accentSoft`          | `--color-accent-soft`           | `#D7B25E24` | Hover wash, selected row background (14% accent)       |
| `accentSecondarySoft` | `--color-accent-secondary-soft` | `#A832412E` | Active filter wash, filtered-count badge (18% crimson) |

### 4.3 3D scene and cube tokens

| Token                   | Hex       | Role                                                           |
| ----------------------- | --------- | -------------------------------------------------------------- |
| `canvasClearColor`      | `#0B0C0E` | Clear colour behind the canvas; equals the page background     |
| `cubeCoreColor`         | `#14161A` | Cubie plastic, overlapping the page surface                    |
| `stickerHoverRim`       | `#D7B25E` | Hover ring and hover emissive tint                             |
| `stickerSelectedRim`    | `#D7B25E` | Selection ring and emissive tint (same gold, higher intensity) |
| `stickerFilteredAccent` | `#4F452E` | Desaturated accent for filtered-out outline and list badge     |
| `stickerReserved`       | `#2E303A` | Filtered-out tile fill; reserved tiles keep their face colour  |

Material constants: `cubeCoreRoughness 0.55`, `cubeCoreMetalness 0.12`, `stickerRoughness 0.62`,
`stickerMetalness 0.0`, `stickerEnvMapIntensity 0.35`.

`canvasClearColor` and `cubeCoreColor` are separate roles even though the default theme matches
`bgPrimary`/`bgSurface`: another palette can clear the scene to a different tone without changing the
page background, or give the cubies a distinct plastic colour.

Emissive intensities (gold tinted, capped at `0.3`): `default 0.05`, `featured 0.09`, `hovered 0.18`,
`selected 0.26`, `filtered 0.0`, `reserved 0.0`.

### 4.4 Lighting tokens

| Token                          | Value                 | Role                                                  |
| ------------------------------ | --------------------- | ----------------------------------------------------- |
| `ambientSky` / `ambientGround` | `#FBF3DA` / `#0B0C0E` | Hemisphere ambient; cream above, obsidian below       |
| `ambientIntensity`             | `0.35`                | Keeps dark faces legible without lifting the black    |
| `keyColor` / `keyIntensity`    | `#FFF3D6` / `1.8`     | Warm editorial key from `(5, 7, 6)`                   |
| `fillColor` / `fillIntensity`  | `#A3A8B4` / `0.35`    | Cool-neutral fill from `(-5, 2, 3)`, no blue cast     |
| `rimColor` / `rimIntensity`    | `#D7B25E` / `0.9`     | Gold rim from `(-2, 3, -6)` separating cube from page |

`#FFF3D6` is intentionally not a core palette token: it is a light tint, not a UI colour, and it lives
with the lighting data so it can be tuned per theme.

### 4.5 Face palette

One face = one category, one fill per face, one checked ink per fill. The cube uses the classic
Rubik's cube colour scheme — white top, yellow bottom, green front, blue back, red right, orange
left — so the 3D object reads immediately as a real cube. Hue is a secondary cue; the glyph and the
category mark carry identity.

| Face | Category      | CSS variable        | Fill      | `stickerInk` | Contrast |
| ---- | ------------- | ------------------- | --------- | ------------ | -------- |
| `F`  | Web           | `--cat-web`         | `#00C853` | `#0B0C0E`    | 8.75:1   |
| `R`  | Open source   | `--cat-open-source` | `#FF1744` | `#0B0C0E`    | 5.09:1   |
| `L`  | 3D / graphics | `--cat-three-d`     | `#FF7A00` | `#0B0C0E`    | 7.49:1   |
| `U`  | Tooling       | `--cat-tooling`     | `#FFFDF7` | `#0B0C0E`    | 19.24:1  |
| `D`  | Design        | `--cat-design`      | `#FFE600` | `#0B0C0E`    | 15.44:1  |
| `B`  | Experiment    | `--cat-experiment`  | `#005CE6` | `#FBF3DA`    | 5.15:1   |

Rules:

- Category colour never replaces the accent state. Gold and crimson sit **on top of** the face fill, so
  selection still reads on green, red, orange, blue, yellow or white.
- Face fills are rendered with high roughness and no specular sheen, so they never compete with the gold
  selection ring.
- The list repeats the same fill per category chip, so the cube and the list agree.
- The atlas reads `stickerInk[face]`; no glyph colour is chosen inside `textures.ts`.
- Centre tech marks sit on a `bgPrimary` plate with a subtle `borderSubtle` stroke; filtered variants
  use the dimmed `stickerFilteredAccent` border instead. No logo colour is introduced into UI CSS.
- Stickers carry no gold ring or corner notch. Reserved slots keep their face fill and stay blank
  (no glyph, border or dot), so the 54 stickers always look like a solved Rubik's cube.

---

## 5. CSS variable bridge

`themeToCssVariables(theme)` maps every colour token to a kebab-case custom property. The mapping is
explicit, exported and unit-tested, so renaming a token cannot silently leave a CSS variable stale.

| Token group | CSS variables                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Surfaces    | `--color-bg-primary`, `--color-bg-surface`, `--color-bg-surface-raised`, `--color-canvas-clear`, `--color-cube-core`, `--color-reserved`   |
| Lines       | `--color-border-subtle`, `--color-border-strong`, `--color-sticker-hover-rim`, `--color-sticker-selected-rim`, `--color-sticker-filtered`  |
| Type        | `--color-text-primary`, `--color-text-secondary`                                                                                           |
| Accents     | `--color-accent-primary`, `--color-accent-secondary`, `--color-on-accent`, `--color-accent-soft`, `--color-accent-secondary-soft`          |
| Faces       | `--cat-web` (`F`), `--cat-open-source` (`R`), `--cat-three-d` (`L`), `--cat-tooling` (`U`), `--cat-design` (`D`), `--cat-experiment` (`B`) |

Lighting intensities are 3D-only and are not emitted as CSS variables.

### Server render (no flash, no JS)

`BaseLayout.astro` serialises the active theme into an inline style block before any other stylesheet:

```astro
---
import '@/styles/global.css';
import { themeToCssText } from '@/theme/css';
import { ACTIVE_THEME } from '@/theme/registry';

const themeCss = themeToCssText(ACTIVE_THEME);
---

<head>
  <style is:inline set:html={themeCss} />
  <!-- title, meta, icon -->
</head>
```

Generated shape:

```css
:root {
  color-scheme: dark;
  --color-bg-primary: #0b0c0e;
  --color-bg-surface: #14161a;
  /* … every colour token, category vars included … */
}
```

Because this is build-time HTML, the palette is correct on first paint, with JavaScript disabled, and in
the `client:only` island before React hydrates.

### Runtime switching

```ts
// inside a client island, never at module scope
setActiveTheme('editorialObsidianGold');
```

The store notifies subscribers. `ThemeProvider` subscribes with `useSyncExternalStore`, rewrites the
custom properties on `document.documentElement` and updates `color-scheme`. DOM components repaint from
CSS; `useTheme()` consumers re-render with the new tokens. No reload, no duplicate palette.

### What stays in `global.css`

`global.css` owns only non-colour foundations: the Rubik `@font-face`, font stacks, spacing scale,
radii, type scale, layout primitives, focus-ring geometry, motion reset. It consumes colour exclusively
through `var(--color-*)`. After Step 0b it contains **zero hexadecimal colour literals**; the vignette is
built from `--color-bg-surface` and `--color-bg-primary`.

---

## 6. Consuming the theme

### DOM (`.astro`, `.tsx`, CSS)

- Use `var(--color-bg-surface)`, `var(--color-accent-primary)`, … everywhere.
- Never write `#RRGGBB` in a component, a style attribute, an SVG fill or a CSS module.
- Server-rendered React components do not need `useTheme()`; the CSS bridge already styles them.
- Inline styles may interpolate CSS variables, for example
  `style={{ background: 'var(--color-accent-soft)' }}`.

### Three.js / R3F

```tsx
const { theme } = useTheme();
const { tokens } = theme;

<ambientLight
  color={tokens.lighting.ambientSky}
  intensity={tokens.lighting.ambientIntensity}
/>
<directionalLight
  color={tokens.lighting.keyColor}
  intensity={tokens.lighting.keyIntensity}
  position={[5, 7, 6]}
/>
<meshStandardMaterial
  color={tokens.cubeCoreColor}
  roughness={tokens.cubeCoreRoughness}
  metalness={tokens.cubeCoreMetalness}
/>
```

The canvas wrapper paints `tokens.canvasClearColor` with the page vignette; the renderer keeps
`alpha: true` and does not attach an opaque scene background.

- Materials and lights read tokens through `useTheme()`; a switch updates them on re-render.
- Per-frame animated values (emissive, scale) stay in refs and `useFrame`; they read the token once and
  interpolate towards it, never into React state.
- `stickerEmissive` supplies the target intensities; do not hardcode `0.18` in a component.
- The texture atlas is built from `tokens.stickerPalette` and `tokens.stickerInk`, passed into
  `lib/cube/textures.ts` as arguments. Use `CanvasTexture` with `SRGBColorSpace` so WebGL hexes match
  the CSS hexes.
- `ACESFilmicToneMapping`, exposure `1.05` and `sRGB` output are renderer settings, not theme tokens.

### Theme switching API

```ts
interface ThemeContextValue {
  theme: Theme;
  themeId: ThemeId;
  themeIds: ThemeId[];
  setTheme(id: ThemeId): void;
}
```

`useTheme()` does not throw outside a provider: it falls back to `ACTIVE_THEME`, so a component can be
unit-rendered or progressively adopted. `ThemeProvider` is mounted once inside the cube island (the only
interactive tree). The page-level DOM is styled by the SSR style block, so no provider is needed in
Astro.

---

## 7. Contrast and readability

Measured with the WCAG 2.1 relative-luminance formula. Text needs ≥ 4.5:1 (normal) or ≥ 3:1 (large,
≥ 24 px or ≥ 19 px bold); non-text UI needs ≥ 3:1.

| Foreground | Background | Ratio       | Allowed use                                        |
| ---------- | ---------- | ----------- | -------------------------------------------------- |
| `#FBF3DA`  | `#0B0C0E`  | **17.64:1** | Body copy, headings — AAA                          |
| `#FBF3DA`  | `#14161A`  | **16.33:1** | Panel copy — AAA                                   |
| `#A3A8B4`  | `#0B0C0E`  | **8.22:1**  | Metadata — AAA                                     |
| `#A3A8B4`  | `#14161A`  | **7.60:1**  | Metadata on panels — AAA                           |
| `#D7B25E`  | `#0B0C0E`  | **9.71:1**  | Links, focus rings, active labels — AAA            |
| `#D7B25E`  | `#14161A`  | **8.99:1**  | Active labels on panels — AAA                      |
| `#FBF3DA`  | `#A83241`  | **5.92:1**  | Text on crimson chips — AA                         |
| `#D7B25E`  | `#A83241`  | **3.26:1**  | ≥ 3:1 only: borders, icons, large text             |
| `#A83241`  | `#0B0C0E`  | **2.98:1**  | **Fills and borders only — never text**            |
| `#252932`  | `#0B0C0E`  | **1.34:1**  | Decorative hairline only, never the sole state cue |

Consequences that are easy to get wrong:

- **Crimson is not a text colour on dark.** It fails text contrast (2.98:1). Use it as a fill behind
  cream text (5.92:1), as a border, or as a 2 px rule paired with a label.
- **Gold is not a background for small cream text.** Cream on gold is ~1.8:1. On gold fills use
  `--color-on-accent` (`#0B0C0E`, 9.71:1).
- **Never signal state with colour alone.** Every state also changes shape, opacity, border or a text
  label (`aria-current`, `aria-pressed`, visible count), so the UI survives grayscale and colour-vision
  deficiency.
- **Borders at `#252932` are decorative.** Interactive affordances need the gold ring or a surface
  change, not a hairline.

### Accessibility mechanics

- Focus ring: `2px solid var(--color-accent-primary)` with `outline-offset: 2px`, visible on every
  interactive element including canvas-adjacent buttons.
- Hover and focus share the gold treatment; selection is distinguished by persistence plus a filled gold
  marker, not by a different hue.
- Under `forced-colors: active`, borders and outlines fall back to `CanvasText` and `Highlight`; do not
  remove outlines in that mode.
- Text over the 3D scene lives in HTML panels/tooltips, never baked into textures.
- A theme switch (when a switcher is added) must be a real button with `aria-pressed`, not a colour
  swatch alone.

---

## 8. Interaction states

State precedence: **selected > hovered > filtered out > featured/reserved > default.**

| State                      | DOM (list, chips, panel)                                                                      | Sticker (3D)                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Default                    | Copy on `--color-bg-primary` / `--color-bg-surface`; `--color-border-subtle` hairline         | Face fill, emissive `0.05`                                                            |
| Featured                   | Small gold corner notch in the glyph, no extra colour                                         | Face fill only (no ring or notch), emissive `0.09`                                    |
| Hovered                    | `--color-bg-surface-raised`, gold 1 px border, gold label                                     | `stickerHoverRim`, emissive `0.18`, scale `1.035`                                     |
| Selected                   | Gold left rule + `aria-current="true"`, gold focus ring, panel border `--color-border-strong` | `stickerSelectedRim` at full opacity, emissive `0.26`, `+0.03` push-out               |
| Filtered out               | 45% opacity + `--color-border-subtle` only; chip stays readable                               | Face fill desaturated, `stickerFilteredAccent` outline, emissive `0`, not interactive |
| Active filter chip         | Crimson fill `--color-accent-secondary` + cream text, `aria-pressed="true"`                   | Matching stickers keep full fill; others filtered out                                 |
| Reserved                   | Muted-dot list placeholder, no link                                                           | Face fill, blank (no glyph or dot), emissive `0`, never interactive                   |
| Error (WebGL/context lost) | `--color-bg-surface` panel, crimson 2 px left border, cream text                              | Canvas replaced by fallback copy                                                      |

- Gold means **“this is the thing”**: focus, hover, selection.
- Crimson means **“this is narrowed or unavailable”**: active filter, filtered-out count, error rule.
  It is never used for success or for ordinary links.
- Selected and filtered are independent: a selected project stays selected when it stops matching, so
  the sticker shows the gold ring and a `filtered` badge in the panel rather than dropping to
  filtered-out (mirrors `rubik-interaction.md` §7).

---

## 9. Typography and spacing (theme-independent in v1)

Type and spacing are product foundations, not theme data: a palette swap must not change the reading
rhythm. They stay in `global.css`.

### 9.1 Rubik is the primary typeface

**Rubik** (Hubert & Fischer, SIL Open Font License 1.1) is the only UI typeface: page headings, body
copy, panel titles, labels, buttons, chips, counters, metadata and the glyphs drawn on the 3D stickers.
The name is a coincidence; the typeface has nothing to do with the Rubik's cube concept.

| Token            | Value                                                                           | Use                                                        |
| ---------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `--font-display` | `'Rubik', system-ui, -apple-system, sans-serif`                                 | `h1`–`h3`, panel titles, project titles                    |
| `--font-sans`    | `'Rubik', system-ui, -apple-system, sans-serif`                                 | Body, labels, chips, buttons, counters, all remaining copy |
| `--font-mono`    | `ui-monospace, 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace` | Literal code and technical identifiers only                |

- `--font-display` and `--font-sans` intentionally share one family. Hierarchy comes from size, weight
  and number, not from a second typeface. Do not reintroduce a serif display face.
- The fallback stack is exactly `'Rubik', system-ui, -apple-system, sans-serif`. Do not append other
  families or a second webfont.
- Rubik is a geometric sans with a large x-height. Use `line-height: 1.6` for body, `1.15` for
  headings and `1.2` for labels/controls; headings use `letter-spacing: -0.01em`, body uses `0`.
- Load the normal (upright) style only. There is no italic UI copy in v1; adding italics would be a
  separate asset and review.

### 9.2 Weights

One variable font covers the whole range; the product uses three weights.

| Role                                                                 | Weight |
| -------------------------------------------------------------------- | ------ |
| Body, descriptions, summaries, prose                                 | `400`  |
| Labels, buttons, chips, navigation, metadata, list indices, counters | `500`  |
| `h1`–`h3`, panel titles, active/selected labels, sticker glyphs      | `600`  |
| `<strong>` and short emphasis inside prose                           | `600`  |

- Do not use `300`: thin strokes lose contrast on obsidian at small sizes. Do not use `700`–`900` in
  v1; if a future component needs them, add the weight deliberately and re-check contrast.
- Counters, years, filter counts and project indices use **Rubik 500 with tabular figures**:
  `font-variant-numeric: tabular-nums` (plus `font-feature-settings: 'tnum' 1` for older engines).
  This stops live counts from changing width and jittering an `aria-live` region. Never set counters in
  the monospace stack.
- Sticker glyphs in the texture atlas use `600` and the same Rubik family once the font is available
  (see §9.3 and `rubik-interaction.md` §3).

### 9.3 Loading in Astro without FOUT or CLS

Rubik is **self-hosted**. No Google Fonts request, no third-party preconnect, no `@fontsource`
dependency.

**Asset**

- `public/fonts/rubik-latin-wght-normal.woff2` — one variable font, `font-weight: 300 900`,
  `font-style: normal`, Latin subset. One request covers every weight the UI uses.
- `public/fonts/Rubik-OFL.txt` — the SIL OFL 1.1 licence shipped with the font.
- Latin subset only, because all copy is English. Include the UI punctuation range (em dash, curly
  quotes, ellipsis, middle dot) in `unicode-range`; do not ship Latin Extended, Cyrillic or Hebrew
  subsets. If the asset is replaced, use a new filename and update both references so caches cannot
  serve the old file.

**`@font-face`** (in `global.css`)

```css
@font-face {
  font-family: 'Rubik';
  src: url('/fonts/rubik-latin-wght-normal.woff2') format('woff2');
  font-weight: 300 900;
  font-style: normal;
  font-display: optional;
  unicode-range:
    U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329,
    U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
```

**Preload** (in `BaseLayout.astro`, before the stylesheet links)

```astro
<link
  rel="preload"
  href="/fonts/rubik-latin-wght-normal.woff2"
  as="font"
  type="font/woff2"
  crossorigin
/>
```

`crossorigin` is required for font preloads even when the file is same-origin; without it the browser
fetches the font twice and defeats the preload.

**Why `font-display: optional`**

- `swap` guarantees a visible font swap and therefore a FOUT; if fallback metrics differ, it also
  produces CLS. `block` risks invisible text. `optional` gives the preloaded font a short block window
  and then keeps the fallback **for that page load** without swapping: no FOUT, no font-swap CLS.
- Preloading from the same origin means the font is normally ready before first paint, so the common
  case still shows Rubik. On a very slow first visit the page renders in the fallback stack; it remains
  readable and stable by design.
- No metric-matched fallback `@font-face` is needed while `optional` is used. If the product later
  requires `swap` (for example, Rubik must appear on first paint on slow links), add a local
  metric-overridden fallback face and verify CLS; see ADR-007.
- Do not use `@import` for fonts, do not add `preconnect` hints for a self-hosted file, and do not load
  separate 400/500/600 files.

**Canvas glyphs**

The sticker atlas draws text into a `CanvasTexture`, so it must not bake the fallback face by accident:

1. Before drawing, `await document.fonts.load('600 128px Rubik')` (with a short timeout).
2. If it resolves, draw with `600 128px 'Rubik', system-ui, -apple-system, sans-serif`.
3. Position glyphs with `ctx.measureText()` and centred baselines, never fixed pixel offsets.
4. If loading fails or times out, draw the same stack so the fallback is used consistently; the canvas
   has a fixed CSS size, so this cannot shift layout.

DOM text needs no JavaScript: the preload plus `@font-face` handle it, so the server-rendered list is
styled with Rubik and remains readable if the font never arrives.

### 9.4 Scale and spacing

- Headings: cream, weight `600`, `letter-spacing: -0.01em`, `text-wrap: balance`.
- Body: `--color-text-primary` for prose, `--color-text-secondary` for metadata; never crimson for
  either. Body text never drops below `400` or below 16 px effective.
- Scale: `--step-0` 1–1.125 rem, `--step-1` 1.2–1.5 rem, `--step-2` 1.5–2.25 rem, `--step-3`
  2–3.5 rem, all `clamp()`-based.
- Spacing: 4 px base (`--space-1` … `--space-16`), radii `6 / 12 / 20 px`.
- Gold appears at most once per component as the primary signal; a card with a gold border must not also
  have a gold title and gold chips.

A future theme may add typography tokens; until then the `Theme` contract is colour + lighting only and
Rubik is a product foundation.

---

## 10. Adding or swapping a theme

The whole palette is one theme file plus an import and one registry entry.

1. **Copy the preset.** Create `src/theme/themes/<kebab-id>.ts` by copying `editorial-obsidian-gold.ts`.
2. **Change identity and values.** Set `id`, `name`, `colorScheme` and every token. Keep every face in
   `stickerPalette`/`stickerInk`; missing keys fail typecheck.
3. **Check contrast.** For every text/fill pair, keep text ≥ 4.5:1 (or ≥ 3:1 for large text and icons).
   `src/tests/theme.test.ts` enforces the core pairs for every registered theme.
4. **Register it.**
   ```ts
   // src/theme/registry.ts
   export const themes = {
     editorialObsidianGold,
     midnightCopper, // new
   } as const satisfies Record<string, Theme>;
   ```
5. **Make it default (only when swapping the shipped palette).**
   ```ts
   export const DEFAULT_THEME_ID = 'midnightCopper' satisfies ThemeId;
   ```
   The SSR style block, the runtime store and every component pick it up; no component changes.
6. **Verify.** `npm run check && npm run lint && npm run test && npm run build`, then visually confirm
   the DOM and the cube use the new palette and that the list/cube category colours agree.
7. **Document it.** Add the palette to this file (values + contrast table) or link its own section; do
   not leave a theme undocumented.

Do **not**: add a colour literal to a component to “fix” one state, duplicate the palette in
`global.css`, or switch colours with a `.light` CSS class. Themes are selected by id and resolved once.

---

## 11. Verification

Automated (`src/tests/theme.test.ts`):

1. Every registered theme has an `id` equal to its registry key, a unique `name` and a valid
   `colorScheme`.
2. Every colour token is `#RRGGBB` or `#RRGGBBAA`; every numeric token is finite and non-negative.
3. `stickerPalette` and `stickerInk` cover exactly `F, R, L, U, D, B`, and face ink meets ≥ 4.5:1 on its
   fill.
4. Core pairs hold for every theme: `textPrimary/bgPrimary ≥ 7`, `textSecondary/bgSurface ≥ 4.5`,
   `accentPrimary/bgPrimary ≥ 4.5`, `textPrimary/accentSecondary ≥ 4.5`, `onAccent/accentPrimary ≥ 4.5`.
5. `themeToCssVariables()` emits unique `--color-*`/`--cat-*` names and the exact seven semantic roles.
6. Source guard: `src/components/**` and `src/styles/global.css` contain no hexadecimal colour literal;
   only `src/theme/themes/**` may own hex values.

Manual:

1. View source: the `<style>` block in `<head>` contains the palette; the page is styled with JS off.
2. DevTools: `getComputedStyle(document.documentElement).getPropertyValue('--color-accent-primary')`
   returns the theme value.
3. Switch theme in a client island; CSS variables, DOM and cube materials/lights change together, with
   no reload and no flash.
4. Grayscale screenshot: hover, selected and filtered states remain distinguishable by ring, opacity or
   label.
5. WebGL: gold accents are visible on all three visible faces, highlights are not clipped, and sticker
   fills match the CSS category chips.
6. Network: exactly one font request (`rubik-latin-wght-normal.woff2`), served from this origin, with no
   `fonts.googleapis.com`, `fonts.gstatic.com` or other third-party font request.
7. Fonts: `document.fonts.check("600 16px Rubik")` is true after load; computed `font-family` starts
   with `Rubik`; 400/500/600 render without requesting additional weight files.
8. Loading: Lighthouse mobile CLS ≤ `0.01` (target `0`) with cache disabled and Slow 4G throttling; no
   visible font swap. Blocking `/fonts/*` leaves the page readable in the fallback stack, with no layout
   shift and no invisible text.
9. Counters: a live count can change without shifting surrounding content (tabular figures), and canvas
   sticker glyphs are drawn in Rubik after `document.fonts.load`, not in the fallback face.

---

## 12. Do not

- Use pure black (`#000`) or pure white (`#FFF`) anywhere; both break the warm obsidian feel.
- Use crimson for body text, links or focus rings.
- Add gradients to stickers, glow filters or rainbow category colours.
- Reuse gold for both selection and filtering — that ambiguity is why crimson owns filter state.
- Hardcode a hex in a component, a CSS file or a `three` material prop instead of reading a token.
- Import `@/theme` from pure logic; pass tokens as arguments instead.
- Change a palette value in only one place: the theme file is the only place.
- Assume a second theme is “just CSS”: 3D materials and lights must read `useTheme()`.
- Load Rubik from Google Fonts or any CDN, or add `@fontsource`: the font is self-hosted.
- Ship separate static 400/500/600 files, italic files, or non-Latin subsets for a Latin-only UI.
- Use the monospace stack for counters, indices, chips or any UI label.
- Use Rubik 300 for body copy or set `font-display: block`.
- Add a serif display face or a second webfont “for contrast”; hierarchy is weight and size.
