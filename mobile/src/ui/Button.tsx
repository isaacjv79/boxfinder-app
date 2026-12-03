import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  StyleProp,
  ViewStyle,
} from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme, ColorToken, TOUCH_MIN } from '../theme';
import { Pressable } from './Pressable';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  icon?: LucideIcon;
  /** Muestra el indicador y bloquea el botón. */
  loading?: boolean;
  /** Texto mientras carga (si no, se conserva `label`). */
  loadingLabel?: string;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

type Look = {
  bg: ColorToken | null;
  fg: ColorToken;
  border: ColorToken | null;
};

const looks: Record<ButtonVariant, Look> = {
  primary: { bg: 'accent', fg: 'onAccent', border: null },
  secondary: { bg: 'surface', fg: 'ink', border: 'line' },
  ghost: { bg: null, fg: 'ink', border: null },
  danger: { bg: 'danger', fg: 'onDanger', border: null },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  loadingLabel,
  disabled = false,
  fullWidth = false,
  accessibilityHint,
  style,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const look = looks[variant];
  const fg = theme.colors[look.fg];
  const inactive = disabled || loading;
  const height = size === 'md' ? 52 : TOUCH_MIN;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      haptic={variant === 'primary' ? 'light' : undefined}
      accessibilityLabel={loading && loadingLabel ? loadingLabel : label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[
        styles.base,
        {
          height,
          borderRadius: theme.radius.control,
          paddingHorizontal: size === 'md' ? theme.space.xl : theme.space.lg,
          backgroundColor: look.bg ? theme.colors[look.bg] : 'transparent',
          borderColor: look.border ? theme.colors[look.border] : 'transparent',
          borderWidth: look.border ? 1 : 0,
          // Deshabilitado (no cargando) se atenúa; cargando se mantiene firme.
          opacity: disabled && !loading ? 0.45 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator size="small" color={fg} />
        ) : Icon ? (
          <Icon size={20} color={fg} strokeWidth={1.75} />
        ) : null}
        <Text
          variant={size === 'md' ? 'bodyStrong' : 'label'}
          numberOfLines={1}
          style={{ color: fg }}
        >
          {loading && loadingLabel ? loadingLabel : label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  fullWidth: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
