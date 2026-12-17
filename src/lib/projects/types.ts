export const CUBE_FACES = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

export type CubeFace = (typeof CUBE_FACES)[number];

export type StickerCoord = 0 | 1 | 2;

export type StickerId = `${CubeFace}${StickerCoord}${StickerCoord}`;

export const PROJECT_CATEGORIES = [
  'web',
  'three-d',
  'tooling',
  'open-source',
  'design',
  'experiment',
] as const;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export const CATEGORY_FACE: Readonly<Record<ProjectCategory, CubeFace>> = {
  web: 'F',
  'open-source': 'R',
  'three-d': 'L',
  tooling: 'U',
  design: 'D',
  experiment: 'B',
};

export const CATEGORY_LABELS: Readonly<Record<ProjectCategory, string>> = {
  web: 'Web',
  'open-source': 'Open source',
  'three-d': '3D / graphics',
  tooling: 'Tooling',
  design: 'Design',
  experiment: 'Experiment',
};

export const CATEGORY_DISPLAY_ORDER: readonly ProjectCategory[] = [
  'web',
  'open-source',
  'three-d',
  'tooling',
  'design',
  'experiment',
];

export interface Project {
  /** Stable, URL-safe. Used as ?project= value and as the sticker slot reference. */
  slug: string;
  title: string;
  /** One sentence, shown on hover tooltip and as the panel subtitle. */
  summary: string;
  /** 1–4 paragraphs, plain text rendered as paragraphs. */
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
  id: StickerId;
  face: CubeFace;
  row: StickerCoord;
  col: StickerCoord;
  project: Project | null;
  /** Precomputed presentation values (memoised once). */
  accent: string;
  /** Two-digit index in dataset order, or an empty string for reserved slots. */
  glyph: string;
  edgeType: 'corner' | 'edge' | 'center';
}
