import { afterEach, describe, expect, it, vi } from 'vitest';

import { prefersReducedMotion, REDUCED_MOTION_QUERY } from '@/lib/motion';
import { FINE_POINTER_QUERY, isFinePointer } from '@/lib/pointer';

function stubMatchMedia(matchesQuery: string): ReturnType<typeof vi.fn> {
  const matchMedia = vi.fn((query: string) => ({
    matches: query === matchesQuery,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal('window', { matchMedia });
  return matchMedia;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isFinePointer', () => {
  it('is false without a browser window or matchMedia', () => {
    expect(isFinePointer()).toBe(false);
    vi.stubGlobal('window', {});
    expect(isFinePointer()).toBe(false);
  });

  it('matches only the fine pointer media query', () => {
    const matchMedia = stubMatchMedia(FINE_POINTER_QUERY);
    expect(isFinePointer()).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith('(pointer: fine)');

    stubMatchMedia('(pointer: coarse)');
    expect(isFinePointer()).toBe(false);
  });
});

describe('prefersReducedMotion', () => {
  it('is false without a browser window or matchMedia', () => {
    expect(prefersReducedMotion()).toBe(false);
    vi.stubGlobal('window', {});
    expect(prefersReducedMotion()).toBe(false);
  });

  it('matches only the reduced-motion media query', () => {
    const matchMedia = stubMatchMedia(REDUCED_MOTION_QUERY);
    expect(prefersReducedMotion()).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');

    stubMatchMedia('(prefers-reduced-motion: no-preference)');
    expect(prefersReducedMotion()).toBe(false);
  });
});
