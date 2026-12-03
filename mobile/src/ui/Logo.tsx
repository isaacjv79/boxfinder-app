import React from 'react';
import { StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme, fonts } from '../theme';
import { t } from '../i18n/es';
import { Text } from './Text';

/**
 * Geometría del símbolo (el «ojo» de un QR) sobre una rejilla de 70: marco de
 * 10 de grosor y núcleo de 30, radios ~22 % del lado de cada cuadro.
 * La misma geometría genera el icono de la app (scripts/brand/).
 */
const SYMBOL_FRAME_PATH =
  'M15.4 0H54.6A15.4 15.4 0 0 1 70 15.4V54.6A15.4 15.4 0 0 1 54.6 70H15.4A15.4 15.4 0 0 1 0 54.6V15.4A15.4 15.4 0 0 1 15.4 0Z' +
  'M18 10A8 8 0 0 0 10 18V52A8 8 0 0 0 18 60H52A8 8 0 0 0 60 52V18A8 8 0 0 0 52 10Z';

export type LogoProps = {
  /** Lado del símbolo en puntos. */
  size?: number;
  /** `symbol`: solo el ojo · `wordmark`: ojo + «BoxFinder». */
  variant?: 'symbol' | 'wordmark';
  style?: StyleProp<ViewStyle>;
};

export function Logo({ size = 40, variant = 'symbol', style }: LogoProps) {
  const theme = useTheme();
  const symbol = (
    <Svg width={size} height={size} viewBox="0 0 70 70" accessible={false}>
      <Path d={SYMBOL_FRAME_PATH} fill={theme.colors.ink} fillRule="evenodd" />
      <Rect
        x={20}
        y={20}
        width={30}
        height={30}
        rx={6.6}
        fill={theme.colors.accent}
      />
    </Svg>
  );

  if (variant === 'symbol') {
    return (
      <View
        style={style}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t.app.name}
      >
        {symbol}
      </View>
    );
  }

  const fontSize = Math.round(size * 0.72);
  return (
    <View
      style={[styles.row, { gap: size * 0.3 }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t.app.name}
    >
      {symbol}
      <Text
        style={{
          fontFamily: fonts.display,
          fontSize,
          lineHeight: Math.round(fontSize * 1.1),
          letterSpacing: -0.02 * fontSize,
          color: theme.colors.ink,
        }}
      >
        {t.app.name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
