import React from 'react';
import { StyleSheet, View } from 'react-native';
import { boxColors, isBoxColor, useTheme, useThemedStyles, Theme, TOUCH_MIN } from '../../theme';
import { Pressable, Text } from '../../ui';
import { es } from '../../i18n/es';

const tb = es.boxes;

type Props = {
  value: string | null;
  onChange: (hex: string) => void;
  /**
   * Color guardado que no está en la paleta: se muestra tal cual como opción
   * «actual» para no perderlo al editar (contrato §1).
   */
  original?: string | null;
};

const PER_ROW = 4;

/** Paleta única de cajas (bug 4): mismas 8 muestras al crear y al editar. */
export function ColorPicker({ value, onChange, original }: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const extra = original && !isBoxColor(original) ? original : null;
  const options: Array<{ hex: string; name: string; label: string }> = [
    ...(extra
      ? [{ hex: extra, name: tb.form.currentColor, label: tb.form.currentColorA11y }]
      : []),
    ...boxColors.map(c => ({
      hex: c.hex,
      name: c.name,
      label: tb.form.colorA11y(c.name),
    })),
  ];
  const selectedName =
    options.find(o => o.hex.toLowerCase() === value?.toLowerCase())?.name ??
    '';

  // Filas de 4 a lo ancho: cada muestra mide ≥ 44 de alto y ocupa su cuarto.
  const rows: Array<Array<(typeof options)[number] | null>> = [];
  for (let i = 0; i < options.length; i += PER_ROW) {
    const row: Array<(typeof options)[number] | null> = options.slice(
      i,
      i + PER_ROW,
    );
    while (row.length < PER_ROW) {
      row.push(null);
    }
    rows.push(row);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text variant="label">{tb.form.color}</Text>
        <Text variant="label" color="inkMuted">
          {selectedName}
        </Text>
      </View>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {rows.map((row, r) => (
          <View key={r} style={styles.row}>
            {row.map((o, i) => {
              if (!o) {
                return <View key={`pad-${i}`} style={styles.cell} />;
              }
              const selected = o.hex.toLowerCase() === value?.toLowerCase();
              return (
                <Pressable
                  key={o.hex}
                  onPress={() => onChange(o.hex)}
                  haptic="selection"
                  accessibilityRole="radio"
                  accessibilityLabel={o.label}
                  accessibilityState={{ selected, checked: selected }}
                  style={[styles.cell, styles.ring, selected && styles.ringSelected]}
                >
                  <View
                    style={[
                      styles.swatch,
                      { backgroundColor: o.hex },
                      // Tonos oscuros (pizarra) casi se funden con el fondo oscuro.
                      theme.isDark && {
                        borderWidth: 1,
                        borderColor: theme.colors.line,
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
    labelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    grid: { gap: t.space.sm },
    row: { flexDirection: 'row', gap: t.space.sm },
    cell: { flex: 1, height: TOUCH_MIN },
    ring: {
      borderRadius: t.radius.control,
      borderWidth: 2,
      borderColor: 'transparent',
      padding: 3,
    },
    ringSelected: { borderColor: t.colors.ink },
    swatch: { flex: 1, borderRadius: t.radius.chip },
  });
