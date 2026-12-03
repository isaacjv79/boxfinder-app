import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight } from 'lucide-react-native';
import { ColorToken, Theme, useTheme, useThemedStyles } from '../../theme';
import { Pressable, Text } from '../../ui';

/** Sección: título pequeño y filas agrupadas en un solo recuadro con borde. */
export function ListSection({
  title,
  children,
  footer,
}: {
  title: string;
  children: React.ReactNode;
  footer?: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.section}>
      <Text variant="label" color="inkMuted" style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={styles.group}>
        {rows.map((row, i) => (
          <View key={i}>
            {i > 0 ? <View style={styles.divider} /> : null}
            {row}
          </View>
        ))}
      </View>
      {footer ? (
        <Text variant="caption" color="inkMuted" style={styles.footer}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

type RowProps = {
  icon: LucideIcon;
  label: string;
  /** Texto secundario bajo la etiqueta. */
  hint?: string;
  /** Valor a la derecha (p. ej. versión). */
  value?: string;
  valueMono?: boolean;
  onPress?: () => void;
  chevron?: boolean;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  accessibilityLabel?: string;
};

export function ListRow({
  icon: Icon,
  label,
  hint,
  value,
  valueMono,
  onPress,
  chevron,
  tone = 'default',
  disabled,
  accessibilityLabel,
}: RowProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const color: ColorToken = tone === 'danger' ? 'danger' : 'ink';
  const content = (
    <View style={styles.row}>
      <Icon
        size={22}
        color={theme.colors[tone === 'danger' ? 'danger' : 'inkMuted']}
        strokeWidth={1.75}
      />
      <View style={styles.rowText}>
        <Text color={color}>{label}</Text>
        {hint ? (
          <Text variant="label" color="inkMuted">
            {hint}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant={valueMono ? 'mono' : 'label'} color="inkMuted">
          {value}
        </Text>
      ) : null}
      {chevron ? (
        <ChevronRight
          size={20}
          color={theme.colors.inkFaint}
          strokeWidth={1.75}
        />
      ) : null}
    </View>
  );
  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={accessibilityLabel ?? `${label}${value ? `, ${value}` : ''}`}
      >
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      pressScale={1}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      style={disabled ? styles.disabled : undefined}
    >
      {content}
    </Pressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    section: { gap: theme.space.sm },
    sectionTitle: { paddingHorizontal: theme.space.xs },
    group: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.line,
      borderRadius: theme.radius.card,
      overflow: 'hidden',
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.line,
      marginLeft: theme.space.lg + 22 + theme.space.md,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space.md,
      minHeight: 56,
      paddingHorizontal: theme.space.lg,
      paddingVertical: theme.space.md,
    },
    rowText: { flex: 1, gap: 2 },
    footer: { paddingHorizontal: theme.space.xs },
    disabled: { opacity: 0.5 },
  });
