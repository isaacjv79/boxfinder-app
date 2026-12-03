import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { Theme, boxColorName, useTheme, useThemedStyles } from '../../theme';
import { Card, Text, formatLocation } from '../../ui';
import { es } from '../../i18n/es';

const detail = es.detail;

type Props = {
  name: string;
  location?: string;
  /** Hex de la caja si se conoce (lista de cajas en memoria). */
  color?: string | null;
  onPress: () => void;
};

/** Caja hija en el carrusel horizontal: cinta, nombre y posición en mono. */
export function ChildBoxCard({ name, location, color, onPress }: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card
      onPress={onPress}
      tapeColor={color || theme.colors.kraft}
      padding={theme.space.md}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={detail.box.childA11y(name, boxColorName(color))}
    >
      <View style={styles.row}>
        <View style={styles.text}>
          <Text variant="label" numberOfLines={1}>
            {name}
          </Text>
          {location ? (
            <Text variant="mono" color="inkMuted">
              {formatLocation(location)}
            </Text>
          ) : null}
        </View>
        <ChevronRight
          size={18}
          color={theme.colors.inkFaint}
          strokeWidth={1.75}
        />
      </View>
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: { width: 176, minHeight: 64 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      flex: 1,
    },
    text: { flex: 1, gap: 2 },
  });
