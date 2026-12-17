import { editorialObsidianGold } from './themes/editorial-obsidian-gold';
import type { Theme } from './types';

export const themes = {
  editorialObsidianGold,
} as const satisfies Record<string, Theme>;

export type ThemeId = keyof typeof themes;

export const DEFAULT_THEME_ID = 'editorialObsidianGold' satisfies ThemeId;

export const ACTIVE_THEME: Theme = themes[DEFAULT_THEME_ID];

export function getTheme(id: ThemeId): Theme {
  return themes[id];
}
