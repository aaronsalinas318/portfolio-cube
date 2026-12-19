import type { CubeFace, StickerSlot } from '@/lib/projects/types';

export interface StickerLogoDefinition {
  src: string;
  label: string;
  description: string;
}

export const STICKER_LOGOS = {
  react: {
    src: '/logos/react.webp',
    label: 'React',
    description: 'React mark on the front face centre sticker.',
  },
  nest: {
    src: '/logos/nest.webp',
    label: 'Nest',
    description: 'Nest mark on the back face centre sticker.',
  },
  linux: {
    src: '/logos/linux.webp',
    label: 'Linux',
    description: 'Linux mark on the top face centre sticker.',
  },
  rust: {
    src: '/logos/rust.webp',
    label: 'Rust',
    description: 'Rust mark on the right face centre sticker.',
  },
} as const satisfies Record<string, StickerLogoDefinition>;

export type StickerLogoKey = keyof typeof STICKER_LOGOS;

/**
 * Face-level mark shown on that face's centre sticker regardless of whether a
 * project is bound there. The four supplied logos cover the three
 * default-camera faces (F, U, R) plus the back face (B); the design and 3D
 * faces keep their numbered project glyphs.
 */
export const CENTER_LOGO_BY_FACE: Partial<Record<CubeFace, StickerLogoKey>> = {
  U: 'linux',
  F: 'react',
  R: 'rust',
  B: 'nest',
};

export function getCenterLogoDefinition(slot: StickerSlot): StickerLogoDefinition | null {
  if (slot.edgeType !== 'center') {
    return null;
  }

  const key = CENTER_LOGO_BY_FACE[slot.face];
  return key ? STICKER_LOGOS[key] : null;
}

export function getCenterLogoForSlot(slot: StickerSlot): string | null {
  return getCenterLogoDefinition(slot)?.src ?? null;
}
