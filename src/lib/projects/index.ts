import { ACTIVE_THEME } from '@/theme/registry';

import { projects as rawProjects } from './projects.data';
import { assertValidDataset as assertValidProjectDataset, buildSlots } from './slots';
import type { Project, StickerSlot } from './types';

export interface AdjacentProjects {
  previous: Project | null;
  next: Project | null;
}

const projectList: Project[] = [...rawProjects];
assertValidProjectDataset(projectList);
Object.freeze(projectList);

let cachedSlots: StickerSlot[] | null = null;

export function getProjects(): readonly Project[] {
  return projectList;
}

export function getProjectBySlug(slug: string): Project | null {
  return projectList.find((project) => project.slug === slug) ?? null;
}

export function getSlots(): StickerSlot[] {
  cachedSlots ??= buildSlots(projectList, ACTIVE_THEME.tokens);
  return cachedSlots;
}

export function getAdjacentProjects(slug: string): AdjacentProjects {
  const ordered = getSlots().flatMap((slot) => (slot.project ? [slot.project] : []));
  const index = ordered.findIndex((project) => project.slug === slug);

  if (index === -1 || ordered.length === 0) {
    return { previous: null, next: null };
  }

  const previousIndex = (index - 1 + ordered.length) % ordered.length;
  const nextIndex = (index + 1) % ordered.length;

  return {
    previous: ordered[previousIndex] ?? null,
    next: ordered[nextIndex] ?? null,
  };
}

export function assertValidDataset(): void {
  assertValidProjectDataset(projectList);
}

export { buildSlots, validateDataset } from './slots';
export {
  CATEGORY_DISPLAY_ORDER,
  CATEGORY_FACE,
  CATEGORY_LABELS,
  CUBE_FACES,
  PROJECT_CATEGORIES,
  type CubeFace,
  type Project,
  type ProjectCategory,
  type StickerCoord,
  type StickerId,
  type StickerSlot,
} from './types';
