import { describe, expect, it } from 'vitest';

import {
  assertValidDataset as assertCanonicalDataset,
  getAdjacentProjects,
  getProjectBySlug,
  getProjects,
  getSlots,
  type Project,
  type StickerId,
} from '@/lib/projects';
import {
  assertValidDataset,
  buildSlots,
  edgeTypeFor,
  parseStickerId,
  validateDataset,
} from '@/lib/projects/slots';
import { CATEGORY_FACE, CUBE_FACES } from '@/lib/projects/types';
import { STICKER_FACES, type StickerFace } from '@/theme/types';
import { ACTIVE_THEME } from '@/theme/registry';

const tokens = ACTIVE_THEME.tokens;
const grid = [0, 1, 2] as const;

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    slug: 'sample-project',
    title: 'Sample Project',
    summary: 'A sample project used by the slot tests.',
    description: ['First paragraph.'],
    year: 2026,
    category: 'web',
    tech: ['react', 'typescript'],
    url: 'https://example.com/sample',
    repoUrl: 'https://github.com/example/sample',
    slot: 'F00',
    ...overrides,
  };
}

describe('sticker id parsing', () => {
  it('parses valid ids and rejects malformed ones', () => {
    expect(parseStickerId('F00')).toEqual({ face: 'F', row: 0, col: 0 });
    expect(parseStickerId('L22')).toEqual({ face: 'L', row: 2, col: 2 });
    expect(parseStickerId('U11')).toEqual({ face: 'U', row: 1, col: 1 });
    expect(parseStickerId('X10')).toBeNull();
    expect(parseStickerId('F3')).toBeNull();
    expect(parseStickerId('F03')).toBeNull();
  });

  it('classifies corners, edges and centers', () => {
    expect(edgeTypeFor(0, 0)).toBe('corner');
    expect(edgeTypeFor(0, 1)).toBe('edge');
    expect(edgeTypeFor(1, 1)).toBe('center');
  });
});

describe('buildSlots', () => {
  it('returns exactly 54 frozen slots in U, D, F, B, R, L row-major order', () => {
    const slots = buildSlots(getProjects(), tokens);
    const expectedIds = CUBE_FACES.flatMap((face) =>
      grid.flatMap((row) => grid.map((col) => `${face}${row}${col}` as StickerId)),
    );

    expect(slots).toHaveLength(54);
    expect(slots.map((slot) => slot.id)).toEqual(expectedIds);
    expect(new Set(slots.map((slot) => slot.id)).size).toBe(54);
    expect(Object.isFrozen(slots)).toBe(true);
    expect(slots.every((slot) => Object.isFrozen(slot))).toBe(true);
  });

  it('fills unbound slots as reserved with their face accent and no project or glyph', () => {
    const projects = getProjects();
    const slots = buildSlots(projects, tokens);
    const reserved = slots.filter((slot) => slot.project === null);

    expect(reserved).toHaveLength(54 - projects.length);
    expect(reserved.length).toBeGreaterThan(0);
    for (const slot of reserved) {
      expect(slot.project).toBeNull();
      expect(slot.glyph).toBe('');
      expect(slot.accent).toBe(tokens.stickerPalette[slot.face]);
    }

    const u10 = slots.find((slot) => slot.id === 'U10');
    expect(u10?.project).toBeNull();
  });

  it('derives edgeType correctly for F00, F01 and F11', () => {
    const slots = buildSlots(getProjects(), tokens);
    expect(slots.find((slot) => slot.id === 'F00')?.edgeType).toBe('corner');
    expect(slots.find((slot) => slot.id === 'F01')?.edgeType).toBe('edge');
    expect(slots.find((slot) => slot.id === 'F11')?.edgeType).toBe('center');

    const counts = { corner: 0, edge: 0, center: 0 };
    for (const slot of slots) {
      counts[slot.edgeType] += 1;
    }
    expect(counts).toEqual({ corner: 24, edge: 24, center: 6 });
  });

  it('resolves accent from the theme palette for the project category', () => {
    const webOnFront = makeProject({ slug: 'web-on-front', slot: 'F00', category: 'web' });
    const webOnTop = makeProject({ slug: 'web-on-top', slot: 'U00', category: 'web' });
    const threeD = makeProject({
      slug: 'three-d-project',
      slot: 'L11',
      category: 'three-d',
    });

    const slots = buildSlots([webOnFront, webOnTop, threeD], tokens);

    expect(slots.find((slot) => slot.id === 'F00')?.accent).toBe(
      tokens.stickerPalette[CATEGORY_FACE.web],
    );
    expect(slots.find((slot) => slot.id === 'U00')?.accent).toBe(
      tokens.stickerPalette[CATEGORY_FACE.web],
    );
    expect(slots.find((slot) => slot.id === 'L11')?.accent).toBe(
      tokens.stickerPalette[CATEGORY_FACE['three-d']],
    );
  });

  it('assigns sequential two-digit glyphs in dataset order', () => {
    const first = makeProject({ slug: 'first', slot: 'L11' });
    const second = makeProject({ slug: 'second', slot: 'U00' });
    const slots = buildSlots([first, second], tokens);

    expect(slots.find((slot) => slot.id === 'L11')?.glyph).toBe('01');
    expect(slots.find((slot) => slot.id === 'U00')?.glyph).toBe('02');
    expect(slots.find((slot) => slot.id === 'F00')?.glyph).toBe('');
  });

  it('preserves project data including the featured flag', () => {
    const featured = makeProject({ slug: 'flagship', slot: 'F00', featured: true });
    const slots = buildSlots([featured], tokens);
    const slot = slots.find((entry) => entry.id === 'F00');

    expect(slot?.project).toEqual(featured);
    expect(slot?.project?.featured).toBe(true);
  });

  it('keeps CubeFace and StickerFace unions in agreement', () => {
    const cubeToTheme: Record<(typeof CUBE_FACES)[number], StickerFace> = {
      U: 'U',
      D: 'D',
      F: 'F',
      B: 'B',
      R: 'R',
      L: 'L',
    };
    const themeToCube: Record<StickerFace, (typeof CUBE_FACES)[number]> = {
      F: 'F',
      R: 'R',
      L: 'L',
      U: 'U',
      D: 'D',
      B: 'B',
    };

    expect(cubeToTheme).toBeDefined();
    expect(themeToCube).toBeDefined();
    expect([...CUBE_FACES].sort()).toEqual([...STICKER_FACES].sort());
  });
});

describe('dataset validation', () => {
  it('rejects duplicate slot assignments and names both slugs', () => {
    const projects = [
      makeProject({ slug: 'alpha', slot: 'F00' }),
      makeProject({ slug: 'beta', slot: 'F00' }),
    ];

    expect(() => assertValidDataset(projects)).toThrow(/Duplicate slot "F00".*alpha.*beta/);
    expect(() => buildSlots(projects, tokens)).toThrow(/Duplicate slot "F00"/);
  });

  it('rejects duplicate slugs', () => {
    const projects = [
      makeProject({ slug: 'same-slug', slot: 'F00' }),
      makeProject({ slug: 'same-slug', slot: 'F01' }),
    ];

    expect(() => assertValidDataset(projects)).toThrow(/Duplicate slug "same-slug"/);
  });

  it('rejects malformed slot ids and bad URL schemes', () => {
    const badSlot = makeProject({ slug: 'bad-slot', slot: 'X99' as StickerId });
    const badUrl = makeProject({ slug: 'bad-url', slot: 'F00', url: 'ftp://example.com/file' });
    const badRepo = makeProject({
      slug: 'bad-repo',
      slot: 'F01',
      repoUrl: 'javascript:alert(1)',
    });

    expect(() => assertValidDataset([badSlot])).toThrow(/Invalid slot "X99"/);
    expect(() => assertValidDataset([badUrl])).toThrow(/Invalid url.*ftp/);
    expect(() => assertValidDataset([badRepo])).toThrow(/Invalid repoUrl/);
    expect(() =>
      assertValidDataset([makeProject({ slug: 'ok-url', slot: 'F00', url: 'http://example.com' })]),
    ).not.toThrow();
  });

  it('collects every violation in a single error', () => {
    const broken = makeProject({
      slug: 'Bad Slug!',
      title: 'x'.repeat(41),
      summary: 'y'.repeat(141),
      description: [],
      tech: ['React', 'one', 'two', 'three', 'four', 'five', 'six'],
      url: 'ftp://example.com',
      slot: 'F00',
    });

    const errors = validateDataset([broken]);
    expect(errors.length).toBeGreaterThanOrEqual(6);
    expect(() => assertValidDataset([broken])).toThrow(/Invalid project dataset/);
  });

  it('provides the real canonical project dataset', () => {
    const projects = getProjects();
    const slots = getSlots();

    expect(projects.map((project) => project.slug)).toEqual([
      'l-efecs-site',
      'ezer-worship',
      'l-efecs',
      'omabits',
    ]);
    expect(projects.map((project) => project.slot)).toEqual(['F00', 'F01', 'R00', 'R01']);
    expect(projects.find((project) => project.slug === 'ezer-worship')?.url).toBe(
      'https://ezer-worship.vercel.app/',
    );
    expect(projects.find((project) => project.slug === 'ezer-worship')?.repoUrl).toBe(
      'https://github.com/aaronsalinas318/ezer-worship',
    );
    expect(projects.find((project) => project.slug === 'l-efecs')?.tech).toEqual(['rust', 'linux']);
    expect(projects.find((project) => project.slug === 'omabits')?.tech).toEqual(['rust', 'linux']);
    expect(projects.find((project) => project.slug === 'l-efecs-site')?.url).toBe(
      'https://l-efecs.vercel.app/',
    );
    expect(
      projects.every(
        (project) =>
          !project.url?.includes('example.com') && !project.repoUrl?.includes('example.com'),
      ),
    ).toBe(true);
    expect(() => assertCanonicalDataset()).not.toThrow();
    expect(slots).toHaveLength(54);
    expect(getSlots()).toBe(slots);
    expect(Object.isFrozen(projects)).toBe(true);
  });

  it('rejects lookup of an unknown slug', () => {
    expect(getProjectBySlug('not-a-real-project')).toBeNull();
    expect(getProjectBySlug('l-efecs')?.title).toBe('L-EFCS');
  });
});

describe('getAdjacentProjects', () => {
  it('wraps at both ends and skips reserved slots', () => {
    const ordered = getSlots().flatMap((slot) => (slot.project ? [slot.project] : []));
    const first = ordered[0];
    const last = ordered.at(-1);
    if (!first || !last) {
      throw new Error('Canonical dataset should contain projects');
    }

    expect(getAdjacentProjects(first.slug).previous?.slug).toBe(last.slug);
    expect(getAdjacentProjects(first.slug).next?.slug).toBe(ordered[1]?.slug);
    expect(getAdjacentProjects(last.slug).previous?.slug).toBe(ordered.at(-2)?.slug);
    expect(getAdjacentProjects(last.slug).next?.slug).toBe(first.slug);

    // Reserved slots occupy the rest of the cube; adjacency skips them.
    const site = getProjectBySlug('l-efecs-site');
    const worship = getProjectBySlug('ezer-worship');
    const linuxEditor = getProjectBySlug('l-efecs');
    const omabits = getProjectBySlug('omabits');
    if (!site || !worship || !linuxEditor || !omabits) {
      throw new Error('Expected all canonical projects');
    }
    expect(getAdjacentProjects(site.slug).next?.slug).toBe(worship.slug);
    expect(getAdjacentProjects(worship.slug).previous?.slug).toBe(site.slug);
    expect(getAdjacentProjects(worship.slug).next?.slug).toBe(linuxEditor.slug);
    expect(getAdjacentProjects(linuxEditor.slug).previous?.slug).toBe(worship.slug);
    expect(getAdjacentProjects(linuxEditor.slug).next?.slug).toBe(omabits.slug);
    expect(getAdjacentProjects(omabits.slug).previous?.slug).toBe(linuxEditor.slug);
  });

  it('returns empty neighbours for an unknown or missing slug', () => {
    expect(getAdjacentProjects('not-a-real-project')).toEqual({
      previous: null,
      next: null,
    });
  });
});
