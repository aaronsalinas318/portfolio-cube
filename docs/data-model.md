# Data Model

## 1. Types

```ts
// src/lib/projects/types.ts
export const CUBE_FACES = ['U', 'D', 'F', 'B', 'R', 'L'] as const;
export type CubeFace = (typeof CUBE_FACES)[number]; // Up, Down, Front, Back, Right, Left

export type ProjectCategory =
  'web' | 'three-d' | 'tooling' | 'open-source' | 'design' | 'experiment';

export interface Project {
  /** Stable, URL-safe. Used as ?project= value and as the sticker slot reference. */
  slug: string;
  title: string;
  /** One sentence, shown on hover tooltip and as the panel subtitle. */
  summary: string;
  /** 2–4 paragraphs, plain text or minimal markdown rendered as paragraphs. */
  description: string[];
  year: number;
  category: ProjectCategory;
  /** Filterable technologies, lowercase-kebab ("react", "three-js", "postgres"). */
  tech: string[];
  /** Primary link. Must be absolute http(s). */
  url?: string;
  repoUrl?: string;
  /** Optional image shown in the detail panel; rendered with fixed aspect ratio. */
  cover?: { src: string; alt: string };
  /** Where this project lives on the cube. Required; validated at build time. */
  slot: StickerId;
  /** Marks corner/edge placements as featured for emphasis. */
  featured?: boolean;
}

export interface StickerSlot {
  id: StickerId; // "F10"
  face: CubeFace; // "F"
  row: 0 | 1 | 2; // 0 = top/up in face-local space
  col: 0 | 1 | 2; // 0 = left in face-local space
  project: Project | null; // null => reserved tile
  /** Precomputed presentation values (memoised once). */
  accent: string; // CSS/three hex derived from category
  glyph: string; // e.g. "01" drawn into the texture atlas
  edgeType: 'corner' | 'edge' | 'center';
}
```

`StickerId` is a template literal type: `` `${CubeFace}${0 | 1 | 2}${0 | 1 | 2}` `` — so a typo like
`"X10"` or `"F3"` is a TypeScript error, not a runtime surprise.

## 2. Sticker indexing scheme

Faces are identified by their outward normal:

| Face | Normal | Face-local "right" | Face-local "down" | Reads as                           |
| ---- | ------ | ------------------ | ----------------- | ---------------------------------- |
| `U`  | `+Y`   | `+X`               | `+Z`              | top of the cube, viewed from above |
| `D`  | `−Y`   | `+X`               | `−Z`              | bottom, viewed from below          |
| `F`  | `+Z`   | `+X`               | `−Y`              | front                              |
| `B`  | `−Z`   | `−X`               | `−Y`              | back                               |
| `R`  | `+X`   | `−Z`               | `−Y`              | right                              |
| `L`  | `−X`   | `+Z`               | `−Y`              | left                               |

Sticker id = `face + row + col`, `row`/`col` in `0..2` measured in face-local space, so `F00` is the
top-left of the front face **as the visitor sees it** and `F22` is bottom-right. `U00` is the
top-left of the top face when looking down with the front face toward the viewer.

All 54 ids: `U00…U22, D00…D22, F00…F22, B00…B22, R00…R22, L00…L22`.

Derivation used by `lib/cube/geometry.ts` (cubie size 1, cube spans `−1.5..1.5`):

```
position = normal * 1.5 + right * (col − 1) + down * (row − 1)
```

Face-local `row`/`col` ordering is what makes the mapping readable; the world position is derived, never
hand-written. `edgeType` follows from `row`/`col`: both in `{0,2}` → corner, one in `{0,2}` → edge,
both `1` → center.

## 3. Dataset conventions

- **One project per slot, one slot per project.** No reuse across faces (ADR-004).
- Default editorial layout: one category per face — `F` web, `R` open-source, `L` three-d, `U` tooling,
  `D` design, `B` experiment. Unused slots stay unbound.
- **Featured placement:** corner stickers (`row`/`col` both extreme) get a subtle accent ring, so the
  most important projects are visible from the default camera angle.
- Glyph: two-digit sequential index in dataset order (`01`…`54`), used in the sticker atlas and as the
  list's leading label. It is stable across content edits unless order changes; it is not an id.
- Colour: `accent` is resolved from `theme.tokens.stickerPalette[face]` (via the project's category), and
  the same value is passed to three. Theme values and the face/category mapping live in
  [theming-and-design-system.md](./theming-and-design-system.md) §4.5. No per-project colours, so the
  cube reads as six faces rather than 54 random tiles. Category is identified primarily by its
  two-letter mark and glyph, with hue as a secondary cue, so the six faces stay distinguishable within
  a restrained palette.
- Text lengths are bounded and validated: `title ≤ 40`, `summary ≤ 140` chars, `tech.length ≤ 6`,
  `description` 1–4 paragraphs. Longer copy lives in the panel, not on the cube.
- **No `any` and no optional-everything**: `slug`, `title`, `summary`, `category`, `tech`, `slot` are
  required; missing fields fail typecheck.

## 4. Validation and failure behaviour

`lib/projects/slots.ts` exports `buildSlots(projects: Project[], tokens: ThemeTokens): StickerSlot[]` which:

1. Verifies slot ids are unique (two projects on one sticker → error naming both slugs).
2. Verifies each `slot` matches the `StickerId` shape and belongs to a real face/row/col.
3. Verifies `slug` uniqueness, URL-safety (`^[a-z0-9-]+$`) and that any `url`/`repoUrl` parses as
   `http:`/`https:`.
4. Derives `accent`, `glyph`, `edgeType`, and fills the remaining 54 − N slots with `project: null`.
5. Returns a frozen, deterministic array ordered `U, D, F, B, R, L` × row × col — the same order on
   every build, so screenshots and tests are stable.

Errors are thrown (build fails) rather than silently degrading: a portfolio with a missing face is a
bug, not a state. In development the error lists every violation at once, not just the first.

## 5. Dataset sourcing and the future seam

- **v1:** `projects.data.ts` is the only source. `lib/projects/index.ts` exposes `getProjects()` and
  `getProjectBySlug()` so no component imports the array directly.
- **v2 (optional Step 10):** the same accessor becomes async and reads from
  `/api/projects.json` (an Astro static endpoint), seeded into TanStack Query with `initialData`
  from the local module. UI code does not change because it already consumes accessors, not raw data.
- **v3 (not planned):** a CMS. The `Project` type is the contract; adapters map CMS fields into it and
  `buildSlots` still validates.

## 6. Example record

```jsonc
{
  "slug": "atlas-engine",
  "title": "Atlas Engine",
  "summary": "A WebGL terrain renderer with chunked LOD streaming.",
  "description": ["...", "..."],
  "year": 2025,
  "category": "three-d",
  "tech": ["three-js", "typescript", "webgl"],
  "url": "https://example.com/atlas",
  "repoUrl": "https://github.com/example/atlas",
  "slot": "L00",
}
```

`L00` is a corner slot — visible from the default camera, flagged as `edgeType: "corner"`, and
therefore a good home for a flagship project.
