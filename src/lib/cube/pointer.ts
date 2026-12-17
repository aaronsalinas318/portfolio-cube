export const DRAG_THRESHOLD_PX = 8;
export const MAX_TAP_MS = 500;

export type GestureOutcome = 'tap' | 'drag' | 'none';

export interface PointerSample {
  x: number;
  y: number;
  time: number;
  pointerId: number;
  button: number;
}

export interface GestureTrackerOptions {
  thresholdPx?: number;
  maxTapMs?: number;
}

export interface GestureTracker {
  down(sample: PointerSample): GestureOutcome;
  move(sample: PointerSample): GestureOutcome;
  up(sample: PointerSample): GestureOutcome;
  cancel(pointerId?: number): GestureOutcome;
  isTracking(): boolean;
}

interface ActiveGesture {
  pointerId: number;
  x0: number;
  y0: number;
  lastX: number;
  lastY: number;
  t0: number;
  accumulated: number;
  moved: boolean;
}

/**
 * Pure drag-vs-tap classifier. It has no DOM dependency: callers pass plain
 * pointer samples so the state machine can be unit tested without a browser.
 */
export function createGestureTracker(options: GestureTrackerOptions = {}): GestureTracker {
  const thresholdPx = options.thresholdPx ?? DRAG_THRESHOLD_PX;
  const maxTapMs = options.maxTapMs ?? MAX_TAP_MS;

  let gesture: ActiveGesture | null = null;
  // Multi-touch cancels selection until every pointer involved has lifted.
  const blockedPointers = new Set<number>();

  return {
    down(sample) {
      if (blockedPointers.size > 0) {
        if (sample.button === 0) {
          blockedPointers.add(sample.pointerId);
        }
        return 'none';
      }

      if (gesture && gesture.pointerId !== sample.pointerId) {
        blockedPointers.add(gesture.pointerId);
        blockedPointers.add(sample.pointerId);
        gesture = null;
        return 'none';
      }

      if (sample.button !== 0) {
        return 'none';
      }

      // A repeated down for the same pointer replaces any stale gesture.
      gesture = {
        pointerId: sample.pointerId,
        x0: sample.x,
        y0: sample.y,
        lastX: sample.x,
        lastY: sample.y,
        t0: sample.time,
        accumulated: 0,
        moved: false,
      };
      return 'none';
    },

    move(sample) {
      if (!gesture || gesture.pointerId !== sample.pointerId) {
        return 'none';
      }

      const deltaX = sample.x - gesture.lastX;
      const deltaY = sample.y - gesture.lastY;
      gesture.lastX = sample.x;
      gesture.lastY = sample.y;
      gesture.accumulated += Math.hypot(deltaX, deltaY);

      if (gesture.accumulated > thresholdPx) {
        gesture.moved = true;
      }

      return gesture.moved ? 'drag' : 'none';
    },

    up(sample) {
      if (blockedPointers.delete(sample.pointerId)) {
        return 'none';
      }

      if (!gesture || gesture.pointerId !== sample.pointerId) {
        return 'none';
      }

      const current = gesture;
      gesture = null;

      const travelled = Math.hypot(sample.x - current.x0, sample.y - current.y0);
      if (current.moved || travelled > thresholdPx) {
        return 'drag';
      }

      if (sample.time - current.t0 > maxTapMs) {
        return 'none';
      }

      if (sample.button !== 0) {
        return 'none';
      }

      return 'tap';
    },

    cancel(pointerId) {
      if (pointerId === undefined) {
        gesture = null;
        blockedPointers.clear();
        return 'none';
      }

      blockedPointers.delete(pointerId);
      if (gesture?.pointerId === pointerId) {
        gesture = null;
      }
      return 'none';
    },

    isTracking() {
      return gesture !== null;
    },
  };
}
