import {
  CATEGORY_LABELS,
  PROJECT_CATEGORIES,
  type Project,
  type ProjectCategory,
} from './projects/types';

export const FILTER_KINDS = ['category', 'tech'] as const;

export type FilterKind = (typeof FILTER_KINDS)[number];

export interface ProjectFilter {
  kind: FilterKind;
  value: string;
}

export interface DerivedTag {
  kind: FilterKind;
  value: string;
  count: number;
}

export interface DerivedTags {
  categories: DerivedTag[];
  tech: DerivedTag[];
}

const CATEGORY_VALUES = new Set<string>(PROJECT_CATEGORIES);
const TECH_VALUE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function matchesFilter(
  project: Pick<Project, 'category' | 'tech'>,
  filter: ProjectFilter | null,
): boolean {
  if (filter === null) {
    return true;
  }

  if (filter.kind === 'category') {
    return project.category === filter.value;
  }

  return project.tech.includes(filter.value);
}

export function isFilteredOut(
  project: Pick<Project, 'category' | 'tech'>,
  filter: ProjectFilter | null,
): boolean {
  return filter !== null && !matchesFilter(project, filter);
}

export function isSameFilter(
  left: ProjectFilter | null | undefined,
  right: ProjectFilter | null | undefined,
): boolean {
  if (left === null || left === undefined || right === null || right === undefined) {
    return (left ?? null) === (right ?? null);
  }
  return left.kind === right.kind && left.value === right.value;
}

export function describeFilter(filter: ProjectFilter): string {
  if (
    filter.kind === 'category' &&
    (PROJECT_CATEGORIES as readonly string[]).includes(filter.value)
  ) {
    return CATEGORY_LABELS[filter.value as ProjectCategory];
  }
  return filter.value;
}

export function filterCount(
  projects: readonly Pick<Project, 'category' | 'tech'>[],
  filter: ProjectFilter | null,
): number {
  return projects.reduce(
    (count, project) => (matchesFilter(project, filter) ? count + 1 : count),
    0,
  );
}

export function deriveTags(projects: readonly Pick<Project, 'category' | 'tech'>[]): DerivedTags {
  const categoryCounts = new Map<ProjectCategory, number>();
  const techCounts = new Map<string, number>();

  for (const project of projects) {
    categoryCounts.set(project.category, (categoryCounts.get(project.category) ?? 0) + 1);
    for (const tech of project.tech) {
      techCounts.set(tech, (techCounts.get(tech) ?? 0) + 1);
    }
  }

  const categories: DerivedTag[] = PROJECT_CATEGORIES.filter((category) =>
    categoryCounts.has(category),
  ).map((value) => ({
    kind: 'category',
    value,
    count: categoryCounts.get(value) ?? 0,
  }));

  const tech: DerivedTag[] = [...techCounts.keys()].sort().map((value) => ({
    kind: 'tech',
    value,
    count: techCounts.get(value) ?? 0,
  }));

  return { categories, tech };
}

export function encodeFilter(filter: ProjectFilter): string {
  return `${filter.kind}:${filter.value}`;
}

export function decodeFilter(raw: string | null | undefined): ProjectFilter | null {
  if (!raw) {
    return null;
  }

  const separator = raw.indexOf(':');
  if (separator <= 0) {
    return null;
  }

  const kind = raw.slice(0, separator);
  const value = raw.slice(separator + 1);

  if (!value || value.includes(':')) {
    return null;
  }

  if (kind === 'category') {
    return CATEGORY_VALUES.has(value) ? { kind, value } : null;
  }

  if (kind === 'tech') {
    return TECH_VALUE_PATTERN.test(value) ? { kind, value } : null;
  }

  return null;
}
