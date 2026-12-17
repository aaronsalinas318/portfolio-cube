import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  applyThemeToElement,
  COLOR_CSS_VARIABLES,
  FACE_CSS_VARIABLES,
  themeToCssText,
  themeToCssVariables,
} from '@/theme/css';
import { ACTIVE_THEME, DEFAULT_THEME_ID, getTheme, themes, type ThemeId } from '@/theme/registry';
import { getActiveTheme, setActiveTheme, subscribeToTheme } from '@/theme/store';
import { STICKER_FACES, type Theme, type ThemeTokens } from '@/theme/types';

const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/;
const HEX_LITERAL_PATTERN = /#[0-9A-Fa-f]{3,8}\b/g;

function parseHex(hex: string): [number, number, number] {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    throw new Error(`Expected an opaque six-digit hex colour, received ${hex}`);
  }
  const value = hex.slice(1);
  return [
    Number.parseInt(value.slice(0, 2), 16) / 255,
    Number.parseInt(value.slice(2, 4), 16) / 255,
    Number.parseInt(value.slice(4, 6), 16) / 255,
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function collectTokenLeaves(value: unknown, path = 'tokens'): Array<[string, unknown]> {
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, nested]) =>
      collectTokenLeaves(nested, `${path}.${key}`),
    );
  }
  return [[path, value]];
}

function walkFiles(target: string): string[] {
  if (!existsSync(target)) {
    return [];
  }
  if (statSync(target).isFile()) {
    return [target];
  }
  return readdirSync(target).flatMap((entry) => walkFiles(join(target, entry)));
}

const root = process.cwd();
const themeEntries = Object.entries(themes) as Array<[ThemeId, Theme]>;
const activeTheme = ACTIVE_THEME;

describe('theme registry', () => {
  it('uses the documented active theme', () => {
    expect(DEFAULT_THEME_ID).toBe('editorialObsidianGold');
    expect(ACTIVE_THEME).toBe(getTheme(DEFAULT_THEME_ID));
  });

  it('gives every registered theme an id equal to its key, a unique name and a valid colorScheme', () => {
    const names = new Set<string>();

    for (const [id, theme] of themeEntries) {
      expect(theme.id).toBe(id);
      expect(theme.name.trim().length).toBeGreaterThan(0);
      expect(names.has(theme.name)).toBe(false);
      expect(['dark', 'light']).toContain(theme.colorScheme);
      names.add(theme.name);
    }
  });
});

describe.each(themeEntries)('theme %s', (_id, theme: Theme) => {
  it('validates every colour and numeric token', () => {
    const leaves = collectTokenLeaves(theme.tokens);
    expect(leaves.length).toBeGreaterThan(0);

    for (const [path, value] of leaves) {
      if (typeof value === 'string') {
        expect(value, path).toMatch(HEX_COLOR_PATTERN);
      } else if (typeof value === 'number') {
        expect(Number.isFinite(value), path).toBe(true);
        expect(value, path).toBeGreaterThanOrEqual(0);
      } else {
        throw new Error(`Unexpected token type at ${path}`);
      }
    }
  });

  it('covers exactly F, R, L, U, D, B for stickerPalette and stickerInk', () => {
    const expectedFaces = [...STICKER_FACES].sort();
    expect(Object.keys(theme.tokens.stickerPalette).sort()).toEqual(expectedFaces);
    expect(Object.keys(theme.tokens.stickerInk).sort()).toEqual(expectedFaces);

    for (const face of STICKER_FACES) {
      const ratio = contrastRatio(
        theme.tokens.stickerInk[face],
        theme.tokens.stickerPalette[face],
      );
      expect(ratio, `ink contrast for face ${face}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('holds the core contrast pairs', () => {
    const { tokens } = theme;
    const pairs: Array<[string, string, string, number]> = [
      ['textPrimary', tokens.textPrimary, tokens.bgPrimary, 7],
      ['textSecondary', tokens.textSecondary, tokens.bgSurface, 4.5],
      ['accentPrimary', tokens.accentPrimary, tokens.bgPrimary, 4.5],
      ['textPrimary', tokens.textPrimary, tokens.accentSecondary, 4.5],
      ['onAccent', tokens.onAccent, tokens.accentPrimary, 4.5],
    ];

    for (const [label, foreground, background, minimum] of pairs) {
      expect(
        contrastRatio(foreground, background),
        `${label} contrast (${foreground} on ${background})`,
      ).toBeGreaterThanOrEqual(minimum);
    }
  });

  it('maps every colour token to unique --color-* and --cat-* variables', () => {
    const variables = themeToCssVariables(theme);
    const names = Object.keys(variables);

    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^--(color|cat)-[a-z0-9-]+$/);
      expect(variables[name]).toMatch(HEX_COLOR_PATTERN);
    }

    expect(variables).toMatchObject({
      '--color-bg-primary': theme.tokens.bgPrimary,
      '--color-bg-surface': theme.tokens.bgSurface,
      '--color-border-subtle': theme.tokens.borderSubtle,
      '--color-text-primary': theme.tokens.textPrimary,
      '--color-text-secondary': theme.tokens.textSecondary,
      '--color-accent-primary': theme.tokens.accentPrimary,
      '--color-accent-secondary': theme.tokens.accentSecondary,
    });

    for (const [token, cssVariable] of Object.entries(COLOR_CSS_VARIABLES)) {
      const tokenValue = theme.tokens[token as keyof ThemeTokens] as string;
      expect(variables[cssVariable]).toBe(tokenValue);
    }

    for (const face of STICKER_FACES) {
      expect(variables[FACE_CSS_VARIABLES[face]]).toBe(theme.tokens.stickerPalette[face]);
    }
  });

  it('serialises a complete :root block and supports a custom selector', () => {
    const css = themeToCssText(theme);
    expect(css).toContain(`:root {\n  color-scheme: ${theme.colorScheme};`);
    expect(css).toContain(`--color-bg-primary: ${theme.tokens.bgPrimary};`);
    expect(css).toContain(`--cat-web: ${theme.tokens.stickerPalette.F};`);

    expect(themeToCssText(theme, '.preview')).toContain('.preview {');
    expect(themeToCssText(theme, '.preview')).not.toContain(':root');
  });
});

describe('CSS bridge', () => {
  it('emits the seven semantic roles and all six face variables', () => {
    const variables = themeToCssVariables(activeTheme);
    expect(variables).toMatchObject({
      '--color-bg-primary': '#0B0C0E',
      '--color-bg-surface': '#14161A',
      '--color-border-subtle': '#252932',
      '--color-text-primary': '#FBF3DA',
      '--color-text-secondary': '#A3A8B4',
      '--color-accent-primary': '#D7B25E',
      '--color-accent-secondary': '#A83241',
      '--cat-web': '#009E60',
      '--cat-open-source': '#C41E3A',
      '--cat-three-d': '#FF5800',
      '--cat-tooling': '#F5F2EA',
      '--cat-design': '#F2D024',
      '--cat-experiment': '#0046AD',
    });
  });

  it('applies all variables and color-scheme to an element', () => {
    const properties = new Map<string, string>();
    const element = {
      style: {
        setProperty(name: string, value: string) {
          properties.set(name, value);
        },
      },
    } as unknown as HTMLElement;

    applyThemeToElement(element, activeTheme);

    for (const [name, value] of Object.entries(themeToCssVariables(activeTheme))) {
      expect(properties.get(name)).toBe(value);
    }
    expect(properties.get('color-scheme')).toBe(activeTheme.colorScheme);
  });
});

describe('theme store', () => {
  afterEach(() => {
    setActiveTheme(DEFAULT_THEME_ID);
  });

  it('starts on the default theme', () => {
    expect(getActiveTheme()).toBe(DEFAULT_THEME_ID);
  });

  it('does not notify subscribers when the active theme is unchanged', () => {
    let notifications = 0;
    const unsubscribe = subscribeToTheme(() => {
      notifications += 1;
    });

    setActiveTheme(DEFAULT_THEME_ID);
    expect(getActiveTheme()).toBe(DEFAULT_THEME_ID);
    expect(notifications).toBe(0);

    unsubscribe();
  });
});

describe('source guard', () => {
  it('forbids hexadecimal colour literals in components and global.css', () => {
    const files = [
      ...walkFiles(resolve(root, 'src/components')),
      resolve(root, 'src/styles/global.css'),
    ].filter((file) => existsSync(file));

    for (const file of files) {
      const contents = readFileSync(file, 'utf8');
      const matches = contents.match(HEX_LITERAL_PATTERN) ?? [];
      expect(matches, relative(root, file)).toEqual([]);
    }
  });

  it('keeps hexadecimal colour literals inside src/theme/themes only', () => {
    const themesRoot = resolve(root, 'src', 'theme', 'themes');
    const files = walkFiles(resolve(root, 'src/theme')).filter(
      (file) => !file.startsWith(`${themesRoot}${sep}`),
    );

    for (const file of files) {
      const contents = readFileSync(file, 'utf8');
      const matches = contents.match(HEX_LITERAL_PATTERN) ?? [];
      expect(matches, relative(root, file)).toEqual([]);
    }
  });
});
