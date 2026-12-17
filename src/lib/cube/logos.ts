import type { ProjectFilter } from '@/lib/filters';
import type { CubeFace, StickerSlot } from '@/lib/projects/types';

export interface StickerLogoDefinition {
  src: string;
  label: string;
  description: string;
  filter: ProjectFilter;
}

export const STICKER_LOGOS = {
  react: {
    src: '/logos/react.webp',
    label: 'React',
    description: 'React projects across the cube.',
    filter: { kind: 'tech', value: 'react' },
  },
  nest: {
    src: '/logos/nest.webp',
    label: 'Nest',
    description: 'Node.js projects across the cube.',
    filter: { kind: 'tech', value: 'node' },
  },
  linux: {
    src: '/logos/linux.webp',
    label: 'Linux',
    description: 'Tooling projects across the cube.',
    filter: { kind: 'category', value: 'tooling' },
  },
  rust: {
    src: '/logos/rust.webp',
    label: 'Rust',
    description: 'Rust projects across the cube.',
    filter: { kind: 'tech', value: 'rust' },
  },
} as const satisfies Record<string, StickerLogoDefinition>;

export type StickerLogoKey = keyof typeof STICKER_LOGOS;

/**
 * Face-level filter mark shown on that face's centre sticker. The four supplied
 * logos cover the three default-camera faces (F, U, R) plus the back face (B);
 * the design and 3D faces keep their numbered project glyphs.
 */
export const CENTER_LOGO_BY_FACE: Partial<Record<CubeFace, StickerLogoKey>> = {
  U: 'linux',
  F: 'react',
  R: 'rust',
  B: 'nest',
};

export function getCenterLogoDefinition(slot: StickerSlot): StickerLogoDefinition | null {
  if (!slot.project || slot.edgeType !== 'center') {
    return null;
  }

  const key = CENTER_LOGO_BY_FACE[slot.face];
  return key ? STICKER_LOGOS[key] : null;
}

export function getCenterLogoForSlot(slot: StickerSlot): string | null {
  return getCenterLogoDefinition(slot)?.src ?? null;
}
