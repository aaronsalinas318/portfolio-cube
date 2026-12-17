import { URL_CHANGE_EVENT } from './events';
import { decodeFilter, deriveTags, encodeFilter, type ProjectFilter } from './filters';
import { getProjectBySlug, getProjects } from './projects';

export const PROJECT_PARAM = 'project';
export const FILTER_PARAM = 'filter';

export interface ProjectUrlState {
  slug: string | null;
  invalid: boolean;
}

export interface FilterUrlState {
  filter: ProjectFilter | null;
  invalid: boolean;
}

export interface PortfolioUrlState {
  slug: string | null;
  filter: ProjectFilter | null;
  invalidProject: boolean;
  invalidFilter: boolean;
}

let knownTags: { categories: Set<string>; tech: Set<string> } | null = null;

function isKnownFilter(filter: ProjectFilter): boolean {
  if (knownTags === null) {
    const tags = deriveTags(getProjects());
    knownTags = {
      categories: new Set(tags.categories.map((tag) => tag.value)),
      tech: new Set(tags.tech.map((tag) => tag.value)),
    };
  }

  return filter.kind === 'category'
    ? knownTags.categories.has(filter.value)
    : knownTags.tech.has(filter.value);
}

/**
 * Normalises the ?project= query parameter against the dataset. Unknown or empty
 * values are reported as invalid so the caller can clean the URL without 404s.
 */
export function parseProjectUrl(search: string): ProjectUrlState {
  const params = new URLSearchParams(search);
  const raw = params.get(PROJECT_PARAM);

  if (raw === null) {
    return { slug: null, invalid: false };
  }

  const slug = raw.trim();
  if (slug && getProjectBySlug(slug)) {
    return { slug, invalid: false };
  }

  return { slug: null, invalid: true };
}

/**
 * Normalises the ?filter= query parameter against the derived tag set. Malformed
 * or unknown filter values are reported as invalid so the URL can be cleaned.
 */
export function parseFilterUrl(search: string): FilterUrlState {
  const params = new URLSearchParams(search);
  const raw = params.get(FILTER_PARAM);

  if (raw === null) {
    return { filter: null, invalid: false };
  }

  const filter = decodeFilter(raw.trim());
  if (!filter || !isKnownFilter(filter)) {
    return { filter: null, invalid: true };
  }

  return { filter, invalid: false };
}

export function parsePortfolioUrl(search: string): PortfolioUrlState {
  const project = parseProjectUrl(search);
  const filter = parseFilterUrl(search);

  return {
    slug: project.slug,
    filter: filter.filter,
    invalidProject: project.invalid,
    invalidFilter: filter.invalid,
  };
}

/**
 * Returns the search string with ?project= set, replaced or removed while
 * preserving unrelated parameters such as ?filter=.
 */
export function updateProjectSearch(search: string, slug: string | null): string {
  const params = new URLSearchParams(search);

  if (slug === null) {
    params.delete(PROJECT_PARAM);
  } else {
    params.set(PROJECT_PARAM, slug);
  }

  const next = params.toString();
  return next ? `?${next}` : '';
}

/**
 * Returns the search string with ?filter= set, replaced or removed while
 * preserving unrelated parameters such as ?project=.
 */
export function updateFilterSearch(search: string, filter: ProjectFilter | null): string {
  const params = new URLSearchParams(search);

  if (filter === null) {
    params.delete(FILTER_PARAM);
  } else {
    params.set(FILTER_PARAM, encodeFilter(filter));
  }

  const next = params.toString();
  return next ? `?${next}` : '';
}

export function readProjectUrlState(): ProjectUrlState {
  if (typeof window === 'undefined') {
    return { slug: null, invalid: false };
  }
  return parseProjectUrl(window.location.search);
}

export function readFilterUrlState(): FilterUrlState {
  if (typeof window === 'undefined') {
    return { filter: null, invalid: false };
  }
  return parseFilterUrl(window.location.search);
}

export function readPortfolioUrlState(): PortfolioUrlState {
  if (typeof window === 'undefined') {
    return { slug: null, filter: null, invalidProject: false, invalidFilter: false };
  }
  return parsePortfolioUrl(window.location.search);
}

export function readProjectSlug(): string | null {
  return readProjectUrlState().slug;
}

export function readFilter(): ProjectFilter | null {
  return readFilterUrlState().filter;
}

function replaceUrlSearch(nextSearch: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;

  if (nextUrl === currentUrl) {
    return;
  }

  window.history.replaceState(window.history.state, '', nextUrl);
  window.dispatchEvent(new Event(URL_CHANGE_EVENT));
}

export function writeProjectSlug(slug: string | null): void {
  if (typeof window === 'undefined') {
    return;
  }
  replaceUrlSearch(updateProjectSearch(window.location.search, slug));
}

export function writeFilter(filter: ProjectFilter | null): void {
  if (typeof window === 'undefined') {
    return;
  }
  replaceUrlSearch(updateFilterSearch(window.location.search, filter));
}

export function onUrlChange(listener: (state: PortfolioUrlState) => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handler = (): void => listener(readPortfolioUrlState());
  window.addEventListener('popstate', handler);
  window.addEventListener(URL_CHANGE_EVENT, handler);

  return () => {
    window.removeEventListener('popstate', handler);
    window.removeEventListener(URL_CHANGE_EVENT, handler);
  };
}
