import { DEFAULT_THEME_ID, type ThemeId } from './registry';

let activeThemeId: ThemeId = DEFAULT_THEME_ID;

const listeners = new Set<() => void>();

export function getActiveTheme(): ThemeId {
  return activeThemeId;
}

export function setActiveTheme(id: ThemeId): void {
  if (id === activeThemeId) {
    return;
  }

  activeThemeId = id;
  for (const listener of [...listeners]) {
    listener();
  }
}

export function subscribeToTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
