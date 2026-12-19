import { URL_CHANGE_EVENT } from './events';
import { getProjectBySlug } from './projects';

export const PROJECT_PARAM = 'project';

export interface ProjectUrlState {
  slug: string | null;
  invalid: boolean;
}

export interface PortfolioUrlState {
  slug: string | null;
  invalidProject: boolean;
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

export function parsePortfolioUrl(search: string): PortfolioUrlState {
  const project = parseProjectUrl(search);

  return {
    slug: project.slug,
    invalidProject: project.invalid,
  };
}

/**
 * Returns the search string with ?project= set, replaced or removed while
 * preserving unrelated parameters.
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

export function readProjectUrlState(): ProjectUrlState {
  if (typeof window === 'undefined') {
    return { slug: null, invalid: false };
  }
  return parseProjectUrl(window.location.search);
}

export function readPortfolioUrlState(): PortfolioUrlState {
  if (typeof window === 'undefined') {
    return { slug: null, invalidProject: false };
  }
  return parsePortfolioUrl(window.location.search);
}

export function readProjectSlug(): string | null {
  return readProjectUrlState().slug;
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
