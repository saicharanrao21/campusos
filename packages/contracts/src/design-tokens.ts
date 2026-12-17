export const CAMPUSOS_TOKENS = {
  colors: {
    ink: '#14213D',
    boardGreen: '#1F6F5C',
    boardGreenDark: '#165244',
    boardGreenTint: '#E6F0EC',
    chalk: '#F7FAF9',
    card: '#FFFFFF',
    line: '#DBE5E1',
    muted: '#526072', // >= 4.5:1 on white/chalk
    marigold: '#F2A900',
    marigoldSurface: '#FFF3D1',
    marigoldText: '#664300',
    alert: '#B3261E',
    alertSurface: '#FCE8E6',
  },
  typography: {
    latinFontFamily: '"Atkinson Hyperlegible", system-ui, -apple-system, sans-serif',
    indicFallbackStack: '"Noto Sans Devanagari", "Noto Sans Telugu", system-ui, sans-serif',
    baseSizePx: 16,
  },
  spacing: {
    minTouchTargetPx: 48,
    cardRadiusPx: 18,
    pillRadiusPx: 999,
    controlRadiusPx: 12,
  },
  motion: {
    durationMs: 200,
    easing: 'cubic-bezier(0.2, 0.0, 0, 1)',
  },
} as const;

export const SUPPORTED_LOCALES = ['en', 'te', 'hi'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
