/**
 * Unified CampusOS × SchoolOne Design Tokens (single source of truth across
 * @campusos/contracts, @campusos/ui campusos-tokens.css, and Flutter schoolone_palette.dart).
 */
export const CAMPUSOS_TOKENS = {
  colors: {
    // Current SchoolOne gradient hero & sidebar tokens
    heroStart: '#5B4BF5',
    heroMid: '#4F46E5',
    heroEnd: '#3B6CF6',
    brand: '#4F46E5',
    brandDark: '#4338CA',
    brandDeep: '#3730A3',
    brandSoft: '#EEF0FF',
    bellDot: '#FF3B5C',

    // Neutral canvas & typography (WCAG 2.2 AA)
    ink: '#13231B',
    canvas: '#F2F6F3',
    surface: '#FFFFFF',
    border: '#DCE5E0',
    muted: '#4F6058',
    ruleBg: '#F3F8FF',
    ruleBorder: '#D6E4FF',
    ruleText: '#1E3A8A',

    // Semantic accents
    success: '#0B6B43',
    successSurface: '#E7F5EE',
    successText: '#07643F',
    warning: '#B45309',
    warningSurface: '#FFF4DC',
    warningText: '#78350F',
    danger: '#C42E2E',
    dangerSurface: '#FDECEC',
    dangerText: '#991B1B',
    info: '#1D4ED8',
    infoSurface: '#E8EFFD',
    violet: '#6D28D9',
    violetSurface: '#F1E9FE',

    // Backward-compatibility aliases
    boardGreen: '#0B6B43',
    boardGreenDark: '#07643F',
    boardGreenTint: '#E7F5EE',
    chalk: '#F2F6F3',
    card: '#FFFFFF',
    line: '#DCE5E0',
    marigold: '#D97706',
    marigoldSurface: '#FFF4DC',
    marigoldText: '#78350F',
    alert: '#C42E2E',
    alertSurface: '#FDECEC',
  },
  pastelTones: {
    lavender: { background: '#EFEAFF', iconBg: '#6D4AFF' },
    peach: { background: '#FFF0E2', iconBg: '#F97316' },
    sky: { background: '#E8F1FF', iconBg: '#3B82F6' },
    mint: { background: '#E6F7EF', iconBg: '#10B981' },
    pink: { background: '#FFE9F1', iconBg: '#EC4899' },
    yellow: { background: '#FFF7DC', iconBg: '#D99100' },
    aqua: { background: '#E4F7F7', iconBg: '#14B8A6' },
    lime: { background: '#EEF7E2', iconBg: '#65A30D' },
    blue: { background: '#E8F0FF', iconBg: '#4F7DF7' },
    purple: { background: '#F1E9FF', iconBg: '#8B5CF6' },
    orange: { background: '#FFF1E6', iconBg: '#F59E0B' },
  },
  typography: {
    latinFontFamily: '"Atkinson Hyperlegible", system-ui, -apple-system, sans-serif',
    indicFallbackStack: '"Noto Sans Devanagari", "Noto Sans Telugu", system-ui, sans-serif',
    baseSizePx: 15,
  },
  spacing: {
    minTouchTargetPx: 48,
    cardRadiusPx: 16,
    pillRadiusPx: 999,
    controlRadiusPx: 12,
  },
  motion: {
    durationMs: 180,
    easing: 'cubic-bezier(0.2, 0.0, 0, 1)',
  },
} as const;

export const SUPPORTED_LOCALES = ['en', 'te', 'hi'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
