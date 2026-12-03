import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, useTheme, useThemedStyles } from '../../theme';
import type { Item } from '../../types';

/** Confianza de la IA en %, o null si no hay dato útil. */
export function confidencePct(item: Pick<Item, 'aiConfidence'>): number | null {
  return item.aiConfidence != null && item.aiConfidence > 0
    ? Math.round(item.aiConfidence * 100)
    : null;
}

/** Barra fija inferior para la acción principal de la pantalla. */
export function BottomBar({ children }: { children: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  return (
    <View
      style={[
        styles.bar,
        { paddingBottom: Math.max(insets.bottom, theme.space.lg) },
      ]}
    >
      {children}
    </View>
  );
}

/** Alto que ocupa `BottomBar` (botón md + márgenes) más aire, para no tapar la lista. */
export function useBottomBarSpace(): number {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  return (
    52 +
    theme.space.md +
    Math.max(insets.bottom, theme.space.lg) +
    theme.space.xxl
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    bar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingTop: t.space.md,
      paddingHorizontal: t.space.screen,
      backgroundColor: t.colors.bg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.colors.line,
    },
  });
