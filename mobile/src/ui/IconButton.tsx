import React from 'react';
import { StyleSheet, StyleProp, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme, ColorToken, TOUCH_MIN } from '../theme';
import { Pressable } from './Pressable';

export type IconButtonProps = {
  icon: LucideIcon;
  /** Obligatorio: el botón no tiene texto visible. */
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress?: () => void;
  /** plain: solo icono · tonal: fondo hundido · outline: borde 1 px. */
  variant?: 'plain' | 'tonal' | 'outline';
  color?: ColorToken;
  /** Tamaño del icono; la zona de toque siempre es ≥ 44. */
  iconSize?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function IconButton({
  icon: Icon,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  variant = 'plain',
  color = 'ink',
  iconSize = 22,
  disabled,
  style,
  testID,
}: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      hitSlop={4}
      style={[
        styles.base,
        { borderRadius: theme.radius.control },
        variant === 'tonal' && { backgroundColor: theme.colors.surfaceSunken },
        variant === 'outline' && styles.outline,
        variant === 'outline' && {
          borderColor: theme.colors.line,
          backgroundColor: theme.colors.surface,
        },
        disabled && styles.disabled,
        style,
      ]}
    >
      <Icon size={iconSize} color={theme.colors[color]} strokeWidth={1.75} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outline: { borderWidth: 1 },
  disabled: { opacity: 0.45 },
});
