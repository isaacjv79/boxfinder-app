import React from 'react';
import { StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../theme';
import { Pressable } from './Pressable';
import { Text } from './Text';

export type ChipProps = {
  label: string;
  /** Si hay `onPress` es un filtro/opción; si no, una etiqueta de solo lectura. */
  onPress?: () => void;
  selected?: boolean;
  icon?: LucideIcon;
  /** Para chips de color: el nombre accesible del color. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Chip({
  label,
  onPress,
  selected = false,
  icon: Icon,
  accessibilityLabel,
  style,
}: ChipProps) {
  const theme = useTheme();
  const { colors } = theme;
  const fg = selected ? colors.ink : colors.inkMuted;

  const inner = (
    <>
      {Icon ? (
        <Icon
          size={20}
          color={selected ? colors.accent : fg}
          strokeWidth={1.75}
        />
      ) : null}
      <Text variant="label" style={{ color: fg }} numberOfLines={1}>
        {label}
      </Text>
    </>
  );

  const frame = [
    styles.base,
    {
      borderRadius: theme.radius.chip,
      backgroundColor: selected ? colors.accentSoft : colors.surface,
      borderColor: selected ? colors.accent : colors.line,
    },
    style,
  ];

  if (!onPress) {
    return (
      <View style={frame} accessibilityLabel={accessibilityLabel ?? label}>
        {inner}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      haptic="selection"
      accessibilityRole="togglebutton"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      hitSlop={{ top: 6, bottom: 6 }}
      style={frame}
    >
      {inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 36,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
});
