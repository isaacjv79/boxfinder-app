import React from 'react';
import {
  StyleSheet,
  View,
  ViewProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../theme';
import { Pressable } from './Pressable';

export type CardProps = ViewProps & {
  /** Si se pasa, la tarjeta es pulsable (escala 0.97). */
  onPress?: () => void;
  /** Franja de color a la izquierda: la «cinta» de la caja (hex de `Container.color`). */
  tapeColor?: string | null;
  /** Relleno interior. 16 por defecto; 0 para contenido a sangre (fotos). */
  padding?: number;
  style?: StyleProp<ViewStyle>;
};

/** Superficie con borde de 1 px, sin sombra. */
export function Card({
  onPress,
  tapeColor,
  padding,
  style,
  children,
  accessibilityLabel,
  accessibilityHint,
  ...rest
}: CardProps) {
  const theme = useTheme();
  const frame = [
    styles.base,
    {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.line,
      borderRadius: theme.radius.card,
    },
    style,
  ];
  const content = (
    <>
      {tapeColor ? (
        <View
          style={[
            styles.tape,
            { backgroundColor: tapeColor },
            // Tonos oscuros (pizarra) casi se funden con el fondo oscuro.
            theme.isDark && { borderWidth: 1, borderColor: theme.colors.line },
          ]}
        />
      ) : null}
      <View style={[styles.body, { padding: padding ?? theme.space.lg }]}>
        {children}
      </View>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={frame}
        {...rest}
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={frame}
      {...rest}
    >
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  tape: { width: 6 },
  body: { flex: 1 },
});
