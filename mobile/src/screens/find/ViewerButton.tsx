import React from 'react';
import { StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { getTheme } from '../../theme';
import { Pressable, Text } from '../../ui';

/** El visor es siempre oscuro: tokens del tema oscuro. */
const dark = getTheme('dark');

export type ViewerButtonProps = {
  icon: LucideIcon;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
  /** Texto bajo el botón (los de la barra inferior lo llevan). */
  caption?: string;
  /** Estado encendido (linterna): fondo precinto. */
  active?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Botón redondo sobre la cámara. `IconButton` del kit toma los colores del
 * tema del sistema; aquí siempre son los del tema oscuro.
 */
export function ViewerButton({
  icon: Icon,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  caption,
  active = false,
  size = 56,
  style,
}: ViewerButtonProps) {
  return (
    <View style={[styles.wrap, style]}>
      <Pressable
        onPress={onPress}
        haptic="light"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ selected: active }}
        hitSlop={6}
        style={[
          styles.button,
          { width: size, height: size, borderRadius: size / 2 },
          active ? styles.on : styles.off,
        ]}
      >
        <Icon
          size={22}
          strokeWidth={1.75}
          color={active ? dark.colors.onAccent : dark.colors.ink}
        />
      </Pressable>
      {caption ? (
        <Text
          variant="caption"
          align="center"
          style={styles.caption}
          importantForAccessibility="no"
          accessibilityElementsHidden
        >
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: dark.space.sm },
  button: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  off: { backgroundColor: dark.colors.surface, borderColor: dark.colors.line },
  on: { backgroundColor: dark.colors.accent, borderColor: dark.colors.accent },
  caption: { color: dark.colors.ink },
});
