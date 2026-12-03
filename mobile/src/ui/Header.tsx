import React from 'react';
import { StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronLeft } from 'lucide-react-native';
import { useTheme, TOUCH_MIN } from '../theme';
import { t } from '../i18n/es';
import { Text } from './Text';
import { IconButton } from './IconButton';
import { StatusPill } from './StatusPill';

export type HeaderProps = {
  title: string;
  /** Línea pequeña sobre el título (ruta, código en mono). */
  eyebrow?: string;
  /** Texto bajo el título. */
  subtitle?: string;
  /** `large`: título display (raíz de pestaña) · `compact`: título heading (pantallas apiladas). */
  size?: 'large' | 'compact';
  /** Muestra el botón volver (llama a `navigation.goBack()`). */
  back?: boolean;
  /** Acciones a la derecha (IconButton). */
  right?: React.ReactNode;
  /** Píldora de sincronización bajo el título. true por defecto. */
  showStatus?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Cabecera propia (las pilas van con `headerShown: false`). No pone safe area: eso es de `Screen`. */
export function Header({
  title,
  eyebrow,
  subtitle,
  size = 'large',
  back = false,
  right,
  showStatus = true,
  style,
}: HeaderProps) {
  const theme = useTheme();
  const navigation = useNavigation();
  const large = size === 'large';

  return (
    <View
      style={[
        styles.wrap,
        { paddingTop: back ? theme.space.xs : theme.space.md },
        style,
      ]}
    >
      {back || (!large && right) ? (
        <View style={styles.bar}>
          {back ? (
            <IconButton
              icon={ChevronLeft}
              accessibilityLabel={t.common.back}
              onPress={() => navigation.goBack()}
              style={styles.backButton}
            />
          ) : (
            <View />
          )}
          {!large ? (
            <Text
              variant="heading"
              numberOfLines={1}
              style={styles.compactTitle}
            >
              {title}
            </Text>
          ) : null}
          <View style={styles.right}>{right}</View>
        </View>
      ) : null}

      {large ? (
        <View style={styles.titleRow}>
          <View style={styles.titleCol}>
            {eyebrow ? (
              <Text variant="mono" color="inkMuted" numberOfLines={1}>
                {eyebrow}
              </Text>
            ) : null}
            <Text variant="display" numberOfLines={2}>
              {title}
            </Text>
          </View>
          {!back && right ? <View style={styles.right}>{right}</View> : null}
        </View>
      ) : null}

      {subtitle ? (
        <Text variant="body" color="inkMuted">
          {subtitle}
        </Text>
      ) : null}
      {showStatus ? <StatusPill style={styles.pill} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, paddingBottom: 12 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: TOUCH_MIN,
  },
  backButton: { marginLeft: -12 },
  compactTitle: { flex: 1, marginHorizontal: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  titleCol: { flex: 1, gap: 2 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pill: { marginTop: 6 },
});
