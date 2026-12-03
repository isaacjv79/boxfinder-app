import React from 'react';
import { StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../theme';
import { Text } from './Text';
import { Button } from './Button';

export type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  message?: string;
  /** Una sola acción, como pide el contrato. */
  action?: { label: string; onPress: () => void; icon?: LucideIcon };
  style?: StyleProp<ViewStyle>;
};

/** Estado vacío: icono en un «sello» hundido, título, texto y una acción. */
export function EmptyState({
  icon: Icon,
  title,
  message,
  action,
  style,
}: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={[styles.wrap, style]}>
      <View
        style={[
          styles.badge,
          {
            backgroundColor: theme.colors.surfaceSunken,
            borderColor: theme.colors.line,
            borderRadius: theme.radius.card,
          },
        ]}
      >
        <Icon size={28} color={theme.colors.inkMuted} strokeWidth={1.75} />
      </View>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {message ? (
        <Text
          variant="body"
          color="inkMuted"
          align="center"
          style={styles.message}
        >
          {message}
        </Text>
      ) : null}
      {action ? (
        <Button
          label={action.label}
          onPress={action.onPress}
          icon={action.icon}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
    gap: 8,
  },
  badge: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: 8,
  },
  message: { maxWidth: 320 },
  action: { marginTop: 16, alignSelf: 'center' },
});
