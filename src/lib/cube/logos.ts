import type { CubeFace, StickerSlot } from '@/lib/projects/types';

export const STICKER_LOGOS = {
  react: '/logos/react.webp',
  nest: '/logos/nest.webp',
  linux: '/logos/linux.webp',
  rust: '/logos/rust.webp',
} as const;

export type StickerLogoKey = keyof typeof STICKER_LOGOS;

/**
 * Face-level tech mark shown on that face's centre sticker. The four supplied
 * logos cover the three default-camera faces (F, U, R) plus the back face (B);
 * the design and 3D faces keep their numbered project glyphs.
 */
export const CENTER_LOGO_BY_FACE: Partial<Record<CubeFace, StickerLogoKey>> = {
  U: 'linux',
  F: 'react',
  R: 'rust',
  B: 'nest',
};

export function getCenterLogoForSlot(slot: StickerSlot): string | null {
  if (!slot.project || slot.edgeType !== 'center') {
    return null;
  }

  const key = CENTER_LOGO_BY_FACE[slot.face];
  return key ? STICKER_LOGOS[key] : null;
}
