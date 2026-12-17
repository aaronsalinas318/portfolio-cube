export const FINE_POINTER_QUERY = '(pointer: fine)';

/**
 * True only for devices with a precise hover-capable pointer (mouse, trackpad).
 * Touch-first devices return false so hover handlers are never attached.
 */
export function isFinePointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(FINE_POINTER_QUERY).matches
  );
}
