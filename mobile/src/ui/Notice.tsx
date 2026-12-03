import React from 'react';
import { StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import { CircleAlert, WifiOff } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ColorToken, Theme, useTheme, useThemedStyles } from '../theme';
import { Text } from './Text';

/** Aviso en línea con cinta de color (sin conexión, caja temporal…). */
export function Notice({
  icon: Icon,
  title,
  message,
  tone = 'warning',
  style,
}: {
  icon: LucideIcon;
  title: string;
  message?: string;
  tone?: Extract<ColorToken, 'warning' | 'danger' | 'inkMuted' | 'accent'>;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={[styles.notice, style]}
      accessible
      accessibilityRole="alert"
      accessibilityLabel={message ? `${title}. ${message}` : title}
    >
      <View
        style={[styles.noticeTape, { backgroundColor: theme.colors[tone] }]}
      />
      <Icon size={20} color={theme.colors[tone]} strokeWidth={1.75} />
      <View style={styles.noticeText}>
        <Text variant="label">{title}</Text>
        {message ? (
          <Text variant="caption" color="inkMuted">
            {message}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Aviso compacto «esta acción necesita conexión» (borde ámbar, icono WifiOff). */
export function OfflineNote({ message }: { message: string }) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.offline} accessibilityRole="alert">
      <WifiOff size={18} color={theme.colors.warning} strokeWidth={1.75} />
      <Text variant="label" color="inkMuted" style={styles.flex}>
        {message}
      </Text>
    </View>
  );
}

/** Error de formulario (no de un campo): título y detalle sobre fondo suave. */
export function FormError({ title, message }: { title: string; message: string }) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={styles.formError}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <CircleAlert size={18} color={theme.colors.danger} strokeWidth={1.75} />
      <View style={styles.noticeText}>
        <Text variant="label">{title}</Text>
        <Text variant="label" color="inkMuted">
          {message}
        </Text>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    notice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: t.space.md,
      padding: t.space.lg,
      paddingLeft: t.space.lg + 4,
      borderRadius: t.radius.card,
      borderWidth: 1,
      borderColor: t.colors.line,
      backgroundColor: t.colors.surface,
      overflow: 'hidden',
    },
    noticeTape: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      width: 4,
    },
    noticeText: { flex: 1, gap: 2 },
    offline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      padding: t.space.md,
      borderRadius: t.radius.control,
      borderWidth: 1,
      borderColor: t.colors.warning,
      backgroundColor: t.colors.surface,
    },
    formError: {
      flexDirection: 'row',
      gap: t.space.md,
      padding: t.space.md,
      borderRadius: t.radius.control,
      backgroundColor: t.colors.accentSoft,
    },
  });
