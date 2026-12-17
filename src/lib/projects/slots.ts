import type { ThemeTokens } from '@/theme/types';

import {
  CATEGORY_FACE,
  CUBE_FACES,
  PROJECT_CATEGORIES,
  type CubeFace,
  type Project,
  type ProjectCategory,
  type StickerCoord,
  type StickerId,
  type StickerSlot,
} from './types';

const SLOT_PATTERN = /^([UDFBRL])([0-2])([0-2])$/;
const SLUG_PATTERN = /^[a-z0-9-]+$/;
const TECH_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const MAX_TITLE_LENGTH = 40;
const MAX_SUMMARY_LENGTH = 140;
const MAX_TECH_COUNT = 6;
const MIN_DESCRIPTION_PARAGRAPHS = 1;
const MAX_DESCRIPTION_PARAGRAPHS = 4;

export interface ParsedStickerId {
  face: CubeFace;
  row: StickerCoord;
  col: StickerCoord;
}

export function parseStickerId(id: string): ParsedStickerId | null {
  const match = SLOT_PATTERN.exec(id);
  if (!match) {
    return null;
  }

  const face = match[1] as CubeFace;
  const row = Number(match[2]) as StickerCoord;
  const col = Number(match[3]) as StickerCoord;
  return { face, row, col };
}

export function edgeTypeFor(row: StickerCoord, col: StickerCoord): StickerSlot['edgeType'] {
  const rowIsEdge = row === 0 || row === 2;
  const colIsEdge = col === 0 || col === 2;

  if (rowIsEdge && colIsEdge) {
    return 'corner';
  }
  if (rowIsEdge || colIsEdge) {
    return 'edge';
  }
  return 'center';
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isProjectCategory(value: string): value is ProjectCategory {
  return (PROJECT_CATEGORIES as readonly string[]).includes(value);
}

export function validateDataset(projects: readonly Project[]): string[] {
  const errors: string[] = [];
  const seenSlugs = new Map<string, string>();
  const seenSlots = new Map<string, string>();

  projects.forEach((project, index) => {
    const label = project.slug.trim() || `project #${index + 1}`;
    const slug = project.slug;

    if (!SLUG_PATTERN.test(slug)) {
      errors.push(
        `Invalid slug "${slug}" on ${label}: expected lowercase letters, digits and hyphens.`,
      );
    }

    const slugOwner = seenSlugs.get(slug);
    if (slugOwner !== undefined) {
      errors.push(`Duplicate slug "${slug}": "${slugOwner}" and "${label}".`);
    } else {
      seenSlugs.set(slug, label);
    }

    if (!project.title.trim() || project.title.length > MAX_TITLE_LENGTH) {
      errors.push(
        `Invalid title on "${label}": expected 1–${MAX_TITLE_LENGTH} characters, received ${project.title.length}.`,
      );
    }

    if (!project.summary.trim() || project.summary.length > MAX_SUMMARY_LENGTH) {
      errors.push(
        `Invalid summary on "${label}": expected 1–${MAX_SUMMARY_LENGTH} characters, received ${project.summary.length}.`,
      );
    }

    if (
      project.description.length < MIN_DESCRIPTION_PARAGRAPHS ||
      project.description.length > MAX_DESCRIPTION_PARAGRAPHS ||
      project.description.some((paragraph) => !paragraph.trim())
    ) {
      errors.push(
        `Invalid description on "${label}": expected ${MIN_DESCRIPTION_PARAGRAPHS}–${MAX_DESCRIPTION_PARAGRAPHS} non-empty paragraphs.`,
      );
    }

    if (!Number.isInteger(project.year) || project.year <= 0) {
      errors.push(`Invalid year on "${label}": expected a positive integer.`);
    }

    if (!isProjectCategory(project.category)) {
      errors.push(`Invalid category on "${label}": "${String(project.category)}".`);
    }

    if (project.tech.length > MAX_TECH_COUNT) {
      errors.push(
        `Invalid tech list on "${label}": expected at most ${MAX_TECH_COUNT} tags, received ${project.tech.length}.`,
      );
    }
    for (const tech of project.tech) {
      if (!TECH_PATTERN.test(tech)) {
        errors.push(`Invalid tech "${tech}" on "${label}": expected lowercase-kebab.`);
      }
    }

    if (project.url !== undefined && !isHttpUrl(project.url)) {
      errors.push(`Invalid url on "${label}": "${project.url}" must use http or https.`);
    }
    if (project.repoUrl !== undefined && !isHttpUrl(project.repoUrl)) {
      errors.push(`Invalid repoUrl on "${label}": "${project.repoUrl}" must use http or https.`);
    }

    if (!parseStickerId(project.slot)) {
      errors.push(`Invalid slot "${project.slot}" on "${label}": expected face + row + col.`);
    } else {
      const slotOwner = seenSlots.get(project.slot);
      if (slotOwner !== undefined) {
        errors.push(
          `Duplicate slot "${project.slot}": "${slotOwner}" and "${label}" both claim it.`,
        );
      } else {
        seenSlots.set(project.slot, label);
      }
    }
  });

  return errors;
}

export function assertValidDataset(projects: readonly Project[]): void {
  const errors = validateDataset(projects);
  if (errors.length > 0) {
    throw new Error(`Invalid project dataset:\n- ${errors.join('\n- ')}`);
  }
}

export function buildSlots(projects: readonly Project[], tokens: ThemeTokens): StickerSlot[] {
  assertValidDataset(projects);

  const boundSlots = new Map<string, { project: Project; glyph: string }>();
  projects.forEach((project, index) => {
    boundSlots.set(project.slot, {
      project,
      glyph: String(index + 1).padStart(2, '0'),
    });
  });

  const slots: StickerSlot[] = [];

  for (const face of CUBE_FACES) {
    for (const row of [0, 1, 2] as const) {
      for (const col of [0, 1, 2] as const) {
        const id = `${face}${row}${col}` as StickerId;
        const bound = boundSlots.get(id);
        const project = bound?.project ?? null;
        const accent = project
          ? tokens.stickerPalette[CATEGORY_FACE[project.category]]
          : tokens.stickerPalette[face];

        const slot: StickerSlot = {
          id,
          face,
          row,
          col,
          project,
          accent,
          glyph: bound?.glyph ?? '',
          edgeType: edgeTypeFor(row, col),
        };
        Object.freeze(slot);
        slots.push(slot);
      }
    }
  }

  Object.freeze(slots);
  return slots;
}
