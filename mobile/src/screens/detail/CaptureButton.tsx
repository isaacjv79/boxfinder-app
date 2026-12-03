import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Theme, useTheme, useThemedStyles } from '../../theme';
import { Pressable, Text } from '../../ui';

type Props = {
  icon: LucideIcon;
  label: string;
  hint: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
};

/** Botón grande de captura (cámara / galería). Se usa muchas veces seguidas: solo responde al toque. */
export function CaptureButton({
  icon: Icon,
  label,
  hint,
  onPress,
  primary = false,
  disabled = false,
}: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const fg = primary ? 'onAccent' : 'ink';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      haptic={primary ? 'light' : undefined}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      style={[
        styles.base,
        primary ? styles.primary : styles.secondary,
        disabled && styles.disabled,
      ]}
    >
      <View style={styles.icon}>
        <Icon size={28} color={theme.colors[fg]} strokeWidth={1.75} />
      </View>
      <View>
        <Text variant="bodyStrong" color={fg}>
          {label}
        </Text>
        <Text
          variant="caption"
          color={primary ? 'onAccent' : 'inkMuted'}
          style={primary ? styles.primaryHint : undefined}
        >
          {hint}
        </Text>
      </View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      flex: 1,
      minHeight: 120,
      borderRadius: t.radius.card,
      padding: t.space.lg,
      justifyContent: 'space-between',
      gap: t.space.md,
    },
    primary: { backgroundColor: t.colors.accent },
    secondary: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.line,
    },
    disabled: { opacity: 0.45 },
    icon: { alignSelf: 'flex-start' },
    primaryHint: { opacity: 0.85 },
  });
