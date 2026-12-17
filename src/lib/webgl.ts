let cachedSupport: boolean | null = null;

/**
 * Probes for a WebGL2 or WebGL context once and disposes the throwaway context.
 * Safe to import in Node; no DOM access happens until the function is called.
 */
export function supportsWebGL(): boolean {
  if (cachedSupport !== null) {
    return cachedSupport;
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const context =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');

    if (!context) {
      cachedSupport = false;
      return cachedSupport;
    }

    const disposable = context as WebGLRenderingContext;
    disposable.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.width = 0;
    canvas.height = 0;
    cachedSupport = true;
  } catch {
    cachedSupport = false;
  }

  return cachedSupport;
}
