import { describe, expect, it } from 'vitest';

import { parsePortfolioUrl, parseProjectUrl, updateProjectSearch } from '@/lib/url-state';
import { getProjects } from '@/lib/projects';

describe('parseProjectUrl', () => {
  const known = getProjects()[0]?.slug ?? '';

  it('returns no selection when the project parameter is absent', () => {
    expect(parseProjectUrl('')).toEqual({ slug: null, invalid: false });
    expect(parseProjectUrl('?filter=category:web')).toEqual({ slug: null, invalid: false });
  });

  it('accepts a known project slug', () => {
    expect(known).not.toBe('');
    expect(parseProjectUrl(`?project=${known}`)).toEqual({ slug: known, invalid: false });
  });

  it('normalises unknown and empty project slugs', () => {
    expect(parseProjectUrl('?project=not-a-project')).toEqual({ slug: null, invalid: true });
    expect(parseProjectUrl('?project=')).toEqual({ slug: null, invalid: true });
    expect(parseProjectUrl('?project=%20')).toEqual({ slug: null, invalid: true });
  });

  it('ignores other query parameters when reading the project', () => {
    expect(parseProjectUrl(`?filter=category:web&project=${known}`)).toEqual({
      slug: known,
      invalid: false,
    });
  });
});

describe('updateProjectSearch', () => {
  const known = getProjects()[0]?.slug ?? '';

  it('sets and replaces the project parameter', () => {
    expect(updateProjectSearch('', known)).toBe(`?project=${known}`);
    expect(updateProjectSearch('?project=old', known)).toBe(`?project=${known}`);
  });

  it('removes only the project parameter while preserving other state', () => {
    expect(updateProjectSearch(`?project=${known}`, null)).toBe('');
    expect(updateProjectSearch(`?filter=category:web&project=${known}`, null)).toBe(
      '?filter=category%3Aweb',
    );
    expect(updateProjectSearch('?filter=category%3Aweb', known)).toBe(
      `?filter=category%3Aweb&project=${known}`,
    );
  });
});

describe('parsePortfolioUrl', () => {
  const known = getProjects()[0]?.slug ?? '';

  it('reads the selected project and flags invalid slugs', () => {
    expect(parsePortfolioUrl(`?project=${known}`)).toEqual({
      slug: known,
      invalidProject: false,
    });
    expect(parsePortfolioUrl('?project=missing')).toEqual({
      slug: null,
      invalidProject: true,
    });
  });

  it('ignores legacy query parameters', () => {
    expect(parsePortfolioUrl(`?project=${known}&filter=category:web`)).toEqual({
      slug: known,
      invalidProject: false,
    });
  });
});
