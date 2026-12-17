import { describe, expect, it } from 'vitest';

import {
  decodeFilter,
  deriveTags,
  encodeFilter,
  filterCount,
  matchesFilter,
  type ProjectFilter,
} from '@/lib/filters';
import { getProjects } from '@/lib/projects';

const sample = [
  { category: 'web' as const, tech: ['react', 'typescript'] },
  { category: 'tooling' as const, tech: ['typescript', 'node'] },
  { category: 'web' as const, tech: ['react'] },
  { category: 'three-d' as const, tech: ['webgl', 'three-js'] },
];

describe('matchesFilter', () => {
  it('matches everything when the filter is null', () => {
    expect(matchesFilter(sample[0]!, null)).toBe(true);
  });

  it('matches category filters', () => {
    const filter: ProjectFilter = { kind: 'category', value: 'web' };
    expect(matchesFilter(sample[0]!, filter)).toBe(true);
    expect(matchesFilter(sample[1]!, filter)).toBe(false);
  });

  it('matches tech filters by membership', () => {
    const filter: ProjectFilter = { kind: 'tech', value: 'typescript' };
    expect(matchesFilter(sample[0]!, filter)).toBe(true);
    expect(matchesFilter(sample[1]!, filter)).toBe(true);
    expect(matchesFilter(sample[2]!, filter)).toBe(false);
  });
});

describe('filterCount', () => {
  it('counts matching projects for every filter shape', () => {
    expect(filterCount(sample, null)).toBe(4);
    expect(filterCount(sample, { kind: 'category', value: 'web' })).toBe(2);
    expect(filterCount(sample, { kind: 'tech', value: 'typescript' })).toBe(2);
    expect(filterCount(sample, { kind: 'tech', value: 'missing-tech' })).toBe(0);
  });
});

describe('deriveTags', () => {
  it('returns deterministic category and sorted tech tags with counts', () => {
    expect(deriveTags(sample)).toEqual({
      categories: [
        { kind: 'category', value: 'web', count: 2 },
        { kind: 'category', value: 'three-d', count: 1 },
        { kind: 'category', value: 'tooling', count: 1 },
      ],
      tech: [
        { kind: 'tech', value: 'node', count: 1 },
        { kind: 'tech', value: 'react', count: 2 },
        { kind: 'tech', value: 'three-js', count: 1 },
        { kind: 'tech', value: 'typescript', count: 2 },
        { kind: 'tech', value: 'webgl', count: 1 },
      ],
    });
  });

  it('covers the canonical dataset', () => {
    const projects = getProjects();
    const tags = deriveTags(projects);

    expect(tags.categories).toHaveLength(6);
    expect(tags.categories.reduce((sum, tag) => sum + tag.count, 0)).toBe(projects.length);
    expect(tags.tech.length).toBeGreaterThan(0);
    expect(filterCount(projects, { kind: 'tech', value: 'typescript' })).toBeGreaterThan(0);
  });
});

describe('filter encoding', () => {
  it('encodes category and tech filters', () => {
    expect(encodeFilter({ kind: 'category', value: 'web' })).toBe('category:web');
    expect(encodeFilter({ kind: 'tech', value: 'three-js' })).toBe('tech:three-js');
  });

  it('decodes valid filters and round-trips encoded values', () => {
    const filters: ProjectFilter[] = [
      { kind: 'category', value: 'web' },
      { kind: 'category', value: 'open-source' },
      { kind: 'tech', value: 'three-js' },
      { kind: 'tech', value: 'web-performance' },
    ];

    for (const filter of filters) {
      expect(decodeFilter(encodeFilter(filter))).toEqual(filter);
    }

    const canonicalTags = deriveTags(getProjects());
    for (const tag of [...canonicalTags.categories, ...canonicalTags.tech]) {
      const filter: ProjectFilter = { kind: tag.kind, value: tag.value };
      expect(decodeFilter(encodeFilter(filter))).toEqual(filter);
    }
  });

  it('rejects malformed or unknown filters', () => {
    const invalid: Array<string | null | undefined> = [
      null,
      undefined,
      '',
      'web',
      ':web',
      'category:',
      'category:unknown',
      'category:three-d:extra',
      'tech:',
      'tech:Three_JS',
      'tech:a:b',
      'unknown:web',
      'filter=category:web',
    ];

    for (const raw of invalid) {
      expect(decodeFilter(raw), String(raw)).toBeNull();
    }
  });
});
