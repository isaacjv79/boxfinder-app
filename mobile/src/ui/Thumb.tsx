import React, { memo, useMemo, useState } from 'react';
import { Image, StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import { ImageOff } from 'lucide-react-native';
import { useTheme } from '../theme';

export type ThumbProps = {
  /** URL o data URI. Vacío o con error de carga → hueco con icono. */
  uri?: string | null;
  /** Lado en px (cuadrada). Sin él ocupa el ancho del padre con proporción 1:1. */
  size?: number;
  /** Radio: `control` (12, filas) por defecto; `none` para fotos de tarjeta. */
  radius?: 'control' | 'chip' | 'none';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Miniatura de artículo: foto o hueco hundido con icono. Una sola para toda la app. */
function ThumbBase({
  uri,
  size,
  radius = 'control',
  accessibilityLabel,
  style,
}: ThumbProps) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  // Objeto estable: un `source` nuevo en cada render hace que Image lo vuelva a comparar.
  const source = useMemo(() => ({ uri: uri ?? '' }), [uri]);
  const box = [
    size ? { width: size, height: size } : styles.fluid,
    {
      borderRadius: radius === 'none' ? 0 : theme.radius[radius],
      backgroundColor: theme.colors.surfaceSunken,
    },
    styles.clip,
    style,
  ];

  if (uri && !failed) {
    return (
      <Image
        source={source}
        style={box as StyleProp<never>}
        onError={() => setFailed(true)}
        accessible={!!accessibilityLabel}
        accessibilityLabel={accessibilityLabel}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View
      style={[box, styles.empty]}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
    >
      <ImageOff
        size={size && size < 72 ? 20 : 28}
        color={theme.colors.inkFaint}
        strokeWidth={1.75}
      />
    </View>
  );
}

export const Thumb = memo(ThumbBase);

const styles = StyleSheet.create({
  fluid: { width: '100%', aspectRatio: 1 },
  clip: { overflow: 'hidden' },
  empty: { alignItems: 'center', justifyContent: 'center' },
});
