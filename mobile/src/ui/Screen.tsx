import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ScrollViewProps,
  StyleSheet,
  View,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Edge, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

export type ScreenProps = {
  children: React.ReactNode;
  /** Bordes con safe area. Por defecto arriba (abajo lo cubre la barra de pestañas). */
  edges?: Edge[];
  /** Envuelve en ScrollView. */
  scroll?: boolean;
  /** Evita el teclado (formularios). */
  keyboard?: boolean;
  /** Margen lateral de 20. true por defecto. */
  padded?: boolean;
  /** Fondo: `bg` (papel) o `surface` (hojas). */
  background?: 'bg' | 'surface';
  scrollProps?: ScrollViewProps;
  contentStyle?: StyleProp<ViewStyle>;
};

/** Contenedor de pantalla: fondo, safe areas, teclado y desplazamiento. */
export function Screen({
  children,
  edges = ['top'],
  scroll = false,
  keyboard = false,
  padded = true,
  background = 'bg',
  scrollProps,
  contentStyle,
}: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // Safe areas en el contenedor exterior: así `contentStyle` (p. ej. un
  // paddingTop propio) nunca pisa el margen de la barra de estado.
  const safe = {
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
    paddingLeft: edges.includes('left') ? insets.left : 0,
    paddingRight: edges.includes('right') ? insets.right : 0,
  };
  const pad = padded ? { paddingHorizontal: theme.space.screen } : null;

  const body = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      contentInsetAdjustmentBehavior="never"
      {...scrollProps}
      contentContainerStyle={[
        styles.grow,
        pad,
        contentStyle,
        scrollProps?.contentContainerStyle,
      ]}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.fill, pad, contentStyle]}>{children}</View>
  );

  return (
    <View
      style={[styles.fill, safe, { backgroundColor: theme.colors[background] }]}
    >
      {keyboard ? (
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
});
