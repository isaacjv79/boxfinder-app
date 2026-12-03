import React from 'react';
import {
  Text as RNText,
  TextProps as RNTextProps,
  TextStyle,
} from 'react-native';
import { useTheme, ColorToken, TypeVariant, MAX_FONT_SCALE } from '../theme';

export type TextProps = RNTextProps & {
  /** Estilo tipográfico del contrato. Por defecto `body`. */
  variant?: TypeVariant;
  /** Token de color. Por defecto `ink`. */
  color?: ColorToken;
  align?: TextStyle['textAlign'];
};

/** Texto con la escala del sistema y Dynamic Type limitado a 1.3×. */
export function Text({
  variant = 'body',
  color = 'ink',
  align,
  style,
  maxFontSizeMultiplier = MAX_FONT_SCALE,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const isHeading =
    variant === 'display' || variant === 'title' || variant === 'heading';
  return (
    <RNText
      accessibilityRole={isHeading ? 'header' : undefined}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[
        theme.type[variant],
        { color: theme.colors[color] },
        align ? { textAlign: align } : null,
        style,
      ]}
      {...rest}
    />
  );
}
