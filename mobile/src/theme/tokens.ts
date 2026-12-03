import { Easing } from 'react-native-reanimated';

/**
 * Tokens del sistema «la etiqueta». Único archivo con valores de color en hex:
 * las pantallas y componentes los leen siempre con `useTheme()`.
 */

export type ColorScheme = 'light' | 'dark';

export const palette = {
  light: {
    bg: '#F6F2EA',
    surface: '#FFFDF8',
    surfaceSunken: '#ECE6DA',
    line: '#DDD5C6',
    ink: '#17150F',
    inkMuted: '#6B6558',
    inkFaint: '#9A9384',
    accent: '#F0541E',
    // Contrato: #FFFFFF. Blanco sobre #F0541E da 3.5:1 (falla AA en texto de
    // 16 px); tinta da 5.2:1 y además coincide con el modo oscuro.
    onAccent: '#17150F',
    accentSoft: '#FCE3D8',
    kraft: '#C9A27A',
    success: '#2F7D4F',
    warning: '#B7791F',
    danger: '#C8321E',
    // Derivados (no están en la tabla del contrato pero salen de ella).
    /** Naranja para TEXTO pequeño (accent sobre papel da 3.1:1; este 5.1:1). */
    accentText: '#B83A0E',
    /** Velo detrás de hojas y avisos modales. */
    scrim: 'rgba(23, 21, 15, 0.42)',
    /** Texto de botones de peligro. */
    onDanger: '#FFFFFF',
    /** Sombra del único elemento flotante permitido. */
    shadow: '#17150F',
  },
  dark: {
    bg: '#12110E',
    surface: '#1C1A16',
    surfaceSunken: '#0C0B09',
    line: '#2E2A23',
    ink: '#F3EEE4',
    inkMuted: '#A39C8D',
    inkFaint: '#6F695D',
    accent: '#FF6A36',
    onAccent: '#17150F',
    accentSoft: '#3A1E12',
    kraft: '#8A6E51',
    success: '#5DBB84',
    warning: '#E0A94A',
    danger: '#F0705C',
    accentText: '#FF6A36',
    scrim: 'rgba(0, 0, 0, 0.6)',
    onDanger: '#17150F',
    shadow: '#000000',
  },
} as const;

export type ColorToken = keyof (typeof palette)['light'];
export type Colors = Record<ColorToken, string>;

/**
 * Paleta única de colores de caja (crear y editar). Se guardan como hex en
 * `Container.color`; el nombre es para accesibilidad.
 */
export const boxColors = [
  { hex: '#F0541E', name: 'Precinto' },
  { hex: '#C9A27A', name: 'Kraft' },
  { hex: '#2F7D4F', name: 'Bosque' },
  { hex: '#2B6CB0', name: 'Azul' },
  { hex: '#7A4FB5', name: 'Ciruela' },
  { hex: '#C8321E', name: 'Rojo' },
  { hex: '#B7791F', name: 'Mostaza' },
  { hex: '#3F4A5A', name: 'Pizarra' },
] as const;

function findBoxColor(hex: string | null | undefined) {
  const key = hex?.toLowerCase();
  return key ? boxColors.find(c => c.hex.toLowerCase() === key) : undefined;
}

/** ¿El hex es uno de la paleta de cajas? (sin distinguir mayúsculas) */
export function isBoxColor(hex: string | null | undefined): boolean {
  return !!findBoxColor(hex);
}

/** Nombre accesible de un color de caja; si no está en la paleta, «Color personalizado». */
export function boxColorName(hex: string | null | undefined): string {
  if (!hex) {
    return 'Sin color';
  }
  return findBoxColor(hex)?.name ?? 'Color personalizado';
}

/** Nombres PostScript (iOS) = nombre de archivo (Android). */
export const fonts = {
  display: 'BricolageGrotesque-Bold',
  displaySemi: 'BricolageGrotesque-SemiBold',
  body: 'InstrumentSans-Regular',
  bodyMedium: 'InstrumentSans-Medium',
  bodySemi: 'InstrumentSans-SemiBold',
  mono: 'JetBrainsMono-Medium',
} as const;

type TypeStyle = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  fontVariant?: Array<'tabular-nums'>;
};

export const type = {
  display: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.68,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.52,
  },
  heading: {
    fontFamily: fonts.displaySemi,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 18 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof type;

/** Dynamic Type: hasta 1.3× (contrato). */
export const MAX_FONT_SCALE = 1.3;

/** Rejilla de 4. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
  /** Margen lateral de pantalla. */
  screen: 20,
} as const;

export const radius = {
  chip: 8,
  control: 12,
  card: 16,
  sheet: 24,
  pill: 999,
} as const;

/** Zona de toque mínima. */
export const TOUCH_MIN = 44;

export const motion = {
  easeOut: Easing.bezier(0.23, 1, 0.32, 1),
  easeInOut: Easing.bezier(0.77, 0, 0.175, 1),
  easeDrawer: Easing.bezier(0.32, 0.72, 0, 1),
  press: 120,
  fast: 180,
  base: 240,
  sheet: 320,
  /** Salidas ~70 % de la entrada. */
  exitFactor: 0.7,
  /** Escalonado de primera carga. */
  stagger: 40,
  staggerMax: 8,
  pressScale: 0.97,
  spring: { damping: 20, stiffness: 220, mass: 1 },
} as const;

/** La única sombra permitida: elementos flotantes (botón de escanear, hoja). */
export function floatingShadow(colors: Colors) {
  return {
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  } as const;
}
