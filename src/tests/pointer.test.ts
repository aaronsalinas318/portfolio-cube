import { describe, expect, it } from 'vitest';

import { createGestureTracker, type PointerSample } from '@/lib/cube/pointer';

function sample(overrides: Partial<PointerSample> = {}): PointerSample {
  return {
    x: 100,
    y: 100,
    time: 0,
    pointerId: 1,
    button: 0,
    ...overrides,
  };
}

describe('createGestureTracker', () => {
  it('classifies a quick release on the same point as a tap', () => {
    const tracker = createGestureTracker();

    expect(tracker.down(sample())).toBe('none');
    expect(tracker.up(sample({ time: 120 }))).toBe('tap');
  });

  it('allows a small movement within the time limit', () => {
    const tracker = createGestureTracker();

    tracker.down(sample());
    expect(tracker.up(sample({ x: 106, time: 300 }))).toBe('tap');
  });

  it('rejects a release 12 px away even without move events', () => {
    const tracker = createGestureTracker();

    tracker.down(sample());
    expect(tracker.up(sample({ x: 112, time: 100 }))).toBe('drag');
  });

  it('tracks cumulative movement and stays a drag when returning to the origin', () => {
    const tracker = createGestureTracker();

    tracker.down(sample());
    expect(tracker.move(sample({ x: 140, time: 50 }))).toBe('drag');
    expect(tracker.move(sample({ x: 100, time: 100 }))).toBe('drag');
    expect(tracker.up(sample({ time: 400 }))).toBe('drag');
  });

  it('does not classify a long press as a tap', () => {
    const tracker = createGestureTracker();

    tracker.down(sample());
    expect(tracker.up(sample({ time: 700 }))).toBe('none');
  });

  it('cancels the active gesture when a second pointer goes down', () => {
    const tracker = createGestureTracker();

    tracker.down(sample({ pointerId: 1 }));
    expect(tracker.isTracking()).toBe(true);
    expect(tracker.down(sample({ pointerId: 2 }))).toBe('none');
    expect(tracker.isTracking()).toBe(false);
    expect(tracker.up(sample({ pointerId: 1, time: 100 }))).toBe('none');
    expect(tracker.up(sample({ pointerId: 2, time: 100 }))).toBe('none');

    // Once every pointer has lifted, selection works again.
    tracker.down(sample({ pointerId: 3 }));
    expect(tracker.up(sample({ pointerId: 3, time: 120 }))).toBe('tap');
  });

  it('ignores right and middle buttons', () => {
    for (const button of [1, 2]) {
      const tracker = createGestureTracker();

      expect(tracker.down(sample({ button }))).toBe('none');
      expect(tracker.isTracking()).toBe(false);
      expect(tracker.up(sample({ button, time: 100 }))).toBe('none');
    }
  });

  it('clears the gesture on cancel and ignores stale moves', () => {
    const tracker = createGestureTracker();

    tracker.down(sample());
    expect(tracker.move(sample({ x: 140, time: 50 }))).toBe('drag');
    expect(tracker.cancel(1)).toBe('none');
    expect(tracker.isTracking()).toBe(false);
    expect(tracker.move(sample({ x: 160, time: 60 }))).toBe('none');
    expect(tracker.up(sample({ time: 80 }))).toBe('none');
  });

  it('supports custom thresholds', () => {
    const tracker = createGestureTracker({ thresholdPx: 4, maxTapMs: 100 });

    tracker.down(sample());
    expect(tracker.up(sample({ x: 105, time: 50 }))).toBe('drag');

    tracker.down(sample({ time: 200 }));
    expect(tracker.up(sample({ time: 350 }))).toBe('none');
  });
});
