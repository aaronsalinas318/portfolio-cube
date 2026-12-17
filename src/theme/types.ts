export const STICKER_FACES = ['F', 'R', 'L', 'U', 'D', 'B'] as const;

export type StickerFace = (typeof STICKER_FACES)[number];

export type ThemeColor = `#${string}`;

export type StickerPalette = Readonly<Record<StickerFace, ThemeColor>>;

export interface LightingTokens {
  ambientSky: ThemeColor;
  ambientGround: ThemeColor;
  ambientIntensity: number;
  keyColor: ThemeColor;
  keyIntensity: number;
  fillColor: ThemeColor;
  fillIntensity: number;
  rimColor: ThemeColor;
  rimIntensity: number;
}

export interface StickerEmissiveTokens {
  default: number;
  featured: number;
  hovered: number;
  selected: number;
  filtered: number;
  reserved: number;
}

export interface ThemeTokens {
  // DOM semantic roles
  bgPrimary: ThemeColor;
  bgSurface: ThemeColor;
  bgSurfaceRaised: ThemeColor;
  borderSubtle: ThemeColor;
  borderStrong: ThemeColor;
  textPrimary: ThemeColor;
  textSecondary: ThemeColor;
  accentPrimary: ThemeColor;
  accentSecondary: ThemeColor;
  onAccent: ThemeColor;
  accentSoft: ThemeColor;
  accentSecondarySoft: ThemeColor;

  // 3D scene and cube roles
  canvasClearColor: ThemeColor;
  cubeCoreColor: ThemeColor;
  cubeCoreRoughness: number;
  cubeCoreMetalness: number;
  stickerHoverRim: ThemeColor;
  stickerSelectedRim: ThemeColor;
  stickerFilteredAccent: ThemeColor;
  stickerReserved: ThemeColor;
  stickerRoughness: number;
  stickerMetalness: number;
  stickerEnvMapIntensity: number;
  stickerEmissive: StickerEmissiveTokens;
  stickerPalette: StickerPalette;
  stickerInk: StickerPalette;
  lighting: LightingTokens;
}

export interface Theme {
  id: string;
  name: string;
  colorScheme: 'dark' | 'light';
  tokens: ThemeTokens;
}
