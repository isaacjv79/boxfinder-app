import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { Container } from '../../types';
import { useThemedStyles, Theme } from '../../theme';
import { Field, haptics } from '../../ui';
import { es } from '../../i18n/es';
import { ColorPicker } from './ColorPicker';
import { GridPositionPicker } from './GridPositionPicker';
import { ParentPicker } from './ParentPicker';
import { parseRow } from './boxTree';

const tb = es.boxes;

export type BoxFormValues = {
  name: string;
  row: string;
  column: string;
  description: string;
  color: string | null;
  parentId: string | null;
};

type Errors = { name?: string; row?: string };

/** Estado y validación del formulario de caja (nombre y fila en línea, sin Alert). */
export function useBoxForm(initial: BoxFormValues) {
  const [values, setValues] = useState<BoxFormValues>(initial);
  const [errors, setErrors] = useState<Errors>({});

  const set = useCallback(
    <K extends keyof BoxFormValues>(key: K, value: BoxFormValues[K]) => {
      setValues(v => ({ ...v, [key]: value }));
      if (key === 'name' || key === 'row') {
        setErrors(e => (e[key as keyof Errors] ? { ...e, [key]: undefined } : e));
      }
    },
    [],
  );

  /** Devuelve la fila numérica si todo es válido; si no, pinta errores y null. */
  const validate = useCallback((): number | null => {
    const next: Errors = {};
    if (!values.name.trim()) {
      next.name = tb.form.nameRequired;
    }
    const row = parseRow(values.row);
    if (row === null) {
      next.row = tb.form.rowRequired;
    }
    setErrors(next);
    if (next.name || next.row) {
      haptics.warning();
      return null;
    }
    return row;
  }, [values]);

  return { values, set, errors, validate };
}

type Props = {
  form: ReturnType<typeof useBoxForm>;
  containers: Container[];
  /** Al editar: la propia caja (se excluye del selector de padre). */
  selfId?: string;
  originalColor?: string | null;
  originalColumn?: string;
  parentDisabledReason?: string | null;
  parentFallbackName?: string | null;
  editable?: boolean;
};

export function BoxForm({
  form,
  containers,
  selfId,
  originalColor,
  originalColumn,
  parentDisabledReason,
  parentFallbackName,
  editable = true,
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const descriptionRef = useRef<TextInput>(null);
  const { values, set, errors } = form;

  return (
    <View style={styles.form}>
      <Field
        label={tb.form.name}
        placeholder={tb.form.namePlaceholder}
        value={values.name}
        onChangeText={text => set('name', text)}
        error={errors.name}
        autoCapitalize="sentences"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => descriptionRef.current?.focus()}
        editable={editable}
        maxLength={100}
      />
      <GridPositionPicker
        column={values.column}
        row={values.row}
        onColumnChange={c => set('column', c)}
        onRowChange={r => set('row', r)}
        rowError={errors.row}
        originalColumn={originalColumn}
      />
      <Field
        ref={descriptionRef}
        label={tb.form.description}
        hint={tb.form.descriptionHint}
        value={values.description}
        onChangeText={text => set('description', text)}
        multiline
        maxLength={2000}
        editable={editable}
      />
      <ColorPicker
        value={values.color}
        onChange={hex => set('color', hex)}
        original={originalColor}
      />
      <ParentPicker
        containers={containers}
        value={values.parentId}
        onChange={id => set('parentId', id)}
        selfId={selfId}
        disabledReason={parentDisabledReason}
        fallbackName={parentFallbackName}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    form: { gap: t.space.xxl },
  });
