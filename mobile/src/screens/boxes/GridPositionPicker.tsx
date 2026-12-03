import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { useThemedStyles, Theme, TOUCH_MIN } from '../../theme';
import { Field, IconButton, Pressable, Text } from '../../ui';
import { es } from '../../i18n/es';
import { COLUMNS, parseRow } from './boxTree';

const tb = es.boxes;

type Props = {
  column: string;
  row: string;
  onColumnChange: (column: string) => void;
  onRowChange: (row: string) => void;
  rowError?: string | null;
  /** Columna guardada fuera de A–H (versiones viejas): se conserva como opción. */
  originalColumn?: string;
};

const PER_ROW = 4;

/**
 * Posición en el estante: columnas A–H como rejilla (bug 5) y fila numérica
 * con botones −/+ (validada: entero ≥ 1).
 */
export function GridPositionPicker({
  column,
  row,
  onColumnChange,
  onRowChange,
  rowError,
  originalColumn,
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const extra =
    originalColumn &&
    !(COLUMNS as readonly string[]).includes(originalColumn.toUpperCase())
      ? originalColumn.toUpperCase()
      : null;
  const options: string[] = [...COLUMNS, ...(extra ? [extra] : [])];
  const rows: Array<Array<string | null>> = [];
  for (let i = 0; i < options.length; i += PER_ROW) {
    const chunk: Array<string | null> = options.slice(i, i + PER_ROW);
    while (chunk.length < PER_ROW) {
      chunk.push(null);
    }
    rows.push(chunk);
  }

  const current = parseRow(row);
  const step = (delta: number) => {
    const next = Math.max(1, (current ?? 1) + delta);
    onRowChange(String(next));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.titleRow}>
        <View style={styles.titleText}>
          <Text variant="label">{tb.form.position}</Text>
          <Text variant="caption" color="inkMuted">
            {tb.form.positionHint}
          </Text>
        </View>
        <View style={styles.preview} accessible={false}>
          <Text variant="mono">{tb.form.positionPreview(row, column)}</Text>
        </View>
      </View>

      <Text variant="caption" color="inkMuted">
        {tb.form.column}
      </Text>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {rows.map((chunk, r) => (
          <View key={r} style={styles.gridRow}>
            {chunk.map((c, i) => {
              if (!c) {
                return <View key={`pad-${i}`} style={styles.cell} />;
              }
              const selected = c === column;
              return (
                <Pressable
                  key={c}
                  onPress={() => onColumnChange(c)}
                  haptic="selection"
                  accessibilityRole="radio"
                  accessibilityLabel={
                    c === extra
                      ? tb.form.currentColumn(c)
                      : tb.form.columnA11y(c)
                  }
                  accessibilityState={{ selected, checked: selected }}
                  style={[
                    styles.cell,
                    styles.columnCell,
                    selected && styles.columnSelected,
                  ]}
                >
                  <Text variant="mono" color={selected ? 'ink' : 'inkMuted'}>
                    {c}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.rowLine}>
        <Field
          label={tb.form.row}
          value={row}
          onChangeText={text => onRowChange(text.replace(/[^0-9]/g, ''))}
          error={rowError}
          keyboardType="number-pad"
          maxLength={3}
          mono
          style={styles.rowField}
        />
        <View style={styles.stepper}>
          <IconButton
            icon={Minus}
            accessibilityLabel={tb.form.rowLess}
            onPress={() => step(-1)}
            disabled={(current ?? 1) <= 1}
            variant="outline"
          />
          <IconButton
            icon={Plus}
            accessibilityLabel={tb.form.rowMore}
            onPress={() => step(1)}
            variant="outline"
          />
        </View>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
    titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md },
    titleText: { flex: 1, gap: 2 },
    preview: {
      minWidth: 56,
      paddingHorizontal: t.space.sm,
      paddingVertical: t.space.xs,
      borderRadius: t.radius.chip,
      borderWidth: 1,
      borderColor: t.colors.line,
      backgroundColor: t.colors.surfaceSunken,
      alignItems: 'center',
    },
    grid: { gap: t.space.sm },
    gridRow: { flexDirection: 'row', gap: t.space.sm },
    cell: { flex: 1, height: TOUCH_MIN },
    columnCell: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: t.radius.control,
      borderWidth: 1,
      borderColor: t.colors.line,
      backgroundColor: t.colors.surfaceSunken,
    },
    columnSelected: {
      borderColor: t.colors.accent,
      backgroundColor: t.colors.accentSoft,
    },
    rowLine: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: t.space.sm,
      marginTop: t.space.xs,
    },
    rowField: { flex: 1 },
    // Alinea los botones con la caja del campo (debajo de su etiqueta).
    stepper: { flexDirection: 'row', gap: t.space.sm, paddingTop: 28 },
  });
