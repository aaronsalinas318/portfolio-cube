import { describe, expect, it } from 'vitest';

import {
  parseFilterUrl,
  parsePortfolioUrl,
  parseProjectUrl,
  updateFilterSearch,
  updateProjectSearch,
} from '@/lib/url-state';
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

describe('parseFilterUrl', () => {
  it('returns no filter when the filter parameter is absent', () => {
    expect(parseFilterUrl('')).toEqual({ filter: null, invalid: false });
    expect(parseFilterUrl('?project=forge-cli')).toEqual({ filter: null, invalid: false });
  });

  it('accepts known category and tech filters', () => {
    expect(parseFilterUrl('?filter=category:web')).toEqual({
      filter: { kind: 'category', value: 'web' },
      invalid: false,
    });
    expect(parseFilterUrl('?filter=tech:typescript')).toEqual({
      filter: { kind: 'tech', value: 'typescript' },
      invalid: false,
    });
  });

  it('normalises malformed, unknown and empty filters', () => {
    expect(parseFilterUrl('?filter=category:unknown')).toEqual({ filter: null, invalid: true });
    expect(parseFilterUrl('?filter=tech:missing-tech')).toEqual({ filter: null, invalid: true });
    expect(parseFilterUrl('?filter=web')).toEqual({ filter: null, invalid: true });
    expect(parseFilterUrl('?filter=')).toEqual({ filter: null, invalid: true });
    expect(parseFilterUrl('?filter=%20')).toEqual({ filter: null, invalid: true });
  });
});

describe('updateFilterSearch', () => {
  const known = getProjects()[0]?.slug ?? '';

  it('sets and replaces the filter parameter', () => {
    expect(updateFilterSearch('', { kind: 'category', value: 'web' })).toBe(
      '?filter=category%3Aweb',
    );
    expect(updateFilterSearch('?filter=tech:css', { kind: 'tech', value: 'three-js' })).toBe(
      '?filter=tech%3Athree-js',
    );
  });

  it('removes only the filter parameter while preserving the selected project', () => {
    expect(updateFilterSearch(`?filter=category:web&project=${known}`, null)).toBe(
      `?project=${known}`,
    );
    expect(updateFilterSearch(`?project=${known}`, { kind: 'category', value: 'web' })).toBe(
      `?project=${known}&filter=category%3Aweb`,
    );
  });
});

describe('parsePortfolioUrl', () => {
  const known = getProjects()[0]?.slug ?? '';

  it('reads selection and filter together and flags each invalid part', () => {
    expect(parsePortfolioUrl(`?project=${known}&filter=category:web`)).toEqual({
      slug: known,
      filter: { kind: 'category', value: 'web' },
      invalidProject: false,
      invalidFilter: false,
    });
    expect(parsePortfolioUrl('?project=missing&filter=tech:missing')).toEqual({
      slug: null,
      filter: null,
      invalidProject: true,
      invalidFilter: true,
    });
  });
});
