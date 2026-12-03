import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import {
  palette,
  type,
  space,
  radius,
  motion,
  fonts,
  floatingShadow,
  ColorScheme,
  Colors,
} from './tokens';

export type Theme = {
  scheme: ColorScheme;
  isDark: boolean;
  colors: Colors;
  type: typeof type;
  space: typeof space;
  radius: typeof radius;
  motion: typeof motion;
  fonts: typeof fonts;
  /** Sombra del único elemento flotante permitido. */
  floating: ReturnType<typeof floatingShadow>;
};

export function getTheme(scheme: ColorScheme): Theme {
  const colors = palette[scheme];
  return {
    scheme,
    isDark: scheme === 'dark',
    colors,
    type,
    space,
    radius,
    motion,
    fonts,
    floating: floatingShadow(colors),
  };
}

const themes = { light: getTheme('light'), dark: getTheme('dark') };

/** Tema activo según el modo del sistema (claro es el de referencia). */
export function useTheme(): Theme {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return themes[scheme];
}

/**
 * Hoja de estilos dependiente del tema, memorizada por esquema.
 * Uso: `const styles = useThemedStyles(makeStyles);` con
 * `const makeStyles = (t: Theme) => StyleSheet.create({...})` fuera del componente.
 */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
