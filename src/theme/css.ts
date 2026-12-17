import { STICKER_FACES, type StickerFace, type Theme, type ThemeTokens } from './types';

type ColorTokenKey = {
  [K in keyof ThemeTokens]: ThemeTokens[K] extends string ? K : never;
}[keyof ThemeTokens];

export const COLOR_CSS_VARIABLES = {
  bgPrimary: '--color-bg-primary',
  bgSurface: '--color-bg-surface',
  bgSurfaceRaised: '--color-bg-surface-raised',
  canvasClearColor: '--color-canvas-clear',
  cubeCoreColor: '--color-cube-core',
  stickerReserved: '--color-reserved',
  borderSubtle: '--color-border-subtle',
  borderStrong: '--color-border-strong',
  stickerHoverRim: '--color-sticker-hover-rim',
  stickerSelectedRim: '--color-sticker-selected-rim',
  stickerFilteredAccent: '--color-sticker-filtered',
  textPrimary: '--color-text-primary',
  textSecondary: '--color-text-secondary',
  accentPrimary: '--color-accent-primary',
  accentSecondary: '--color-accent-secondary',
  onAccent: '--color-on-accent',
  accentSoft: '--color-accent-soft',
  accentSecondarySoft: '--color-accent-secondary-soft',
} as const satisfies Record<ColorTokenKey, `--color-${string}`>;

export const FACE_CSS_VARIABLES = {
  F: '--cat-web',
  R: '--cat-open-source',
  L: '--cat-three-d',
  U: '--cat-tooling',
  D: '--cat-design',
  B: '--cat-experiment',
} as const satisfies Record<StickerFace, `--cat-${string}`>;

export function themeToCssVariables(theme: Theme): Record<string, string> {
  const variables: Record<string, string> = {};
  const { tokens } = theme;

  for (const [token, cssVariable] of Object.entries(COLOR_CSS_VARIABLES) as Array<
    [ColorTokenKey, string]
  >) {
    variables[cssVariable] = tokens[token];
  }

  for (const face of STICKER_FACES) {
    variables[FACE_CSS_VARIABLES[face]] = tokens.stickerPalette[face];
  }

  return variables;
}

export function themeToCssText(theme: Theme, selector = ':root'): string {
  const variables = themeToCssVariables(theme);
  const declarations = [
    `color-scheme: ${theme.colorScheme};`,
    ...Object.entries(variables).map(([name, value]) => `${name}: ${value};`),
  ];

  return `${selector} {\n${declarations.map((line) => `  ${line}`).join('\n')}\n}\n`;
}

export function applyThemeToElement(element: HTMLElement, theme: Theme): void {
  for (const [name, value] of Object.entries(themeToCssVariables(theme))) {
    element.style.setProperty(name, value);
  }
  element.style.setProperty('color-scheme', theme.colorScheme);
}
