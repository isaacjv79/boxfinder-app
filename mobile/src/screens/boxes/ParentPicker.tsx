import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Check, ChevronDown, ChevronUp, CornerDownRight } from 'lucide-react-native';
import type { Container } from '../../types';
import { useTheme, useThemedStyles, Theme, motion } from '../../theme';
import { Field, Pressable, Text } from '../../ui';
import { es } from '../../i18n/es';
import { normalize, parentCandidates } from './boxTree';

const tb = es.boxes;

type Props = {
  containers: Container[];
  value: string | null;
  onChange: (parentId: string | null) => void;
  /** Caja que se edita: se excluye ella y sus descendientes. */
  selfId?: string;
  /** Si hay motivo, el selector queda bloqueado y lo explica. */
  disabledReason?: string | null;
  /** Nombre del padre actual si no está en la lista cargada (p. ej. de un equipo). */
  fallbackName?: string | null;
};

const MAX_RESULTS = 8;

/**
 * Selector de caja padre en línea (no abre otra hoja encima de la hoja
 * nativa). Con búsqueda; excluye temporales, la propia caja y descendientes.
 */
export function ParentPicker({
  containers,
  value,
  onChange,
  selfId,
  disabledReason,
  fallbackName,
}: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const candidates = useMemo(
    () => parentCandidates(containers, selfId),
    [containers, selfId],
  );
  const selected = value ? containers.find(c => c.id === value) : undefined;
  const selectedName =
    selected?.name ?? (value ? fallbackName ?? '' : tb.form.parentNone);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    const list = q
      ? candidates.filter(
          c =>
            normalize(c.name).includes(q) ||
            normalize(c.location ?? '').includes(q),
        )
      : candidates;
    return list.slice(0, MAX_RESULTS);
  }, [candidates, query]);

  const pick = (id: string | null) => {
    onChange(id);
    setOpen(false);
    setQuery('');
  };

  const disabled = !!disabledReason;

  return (
    <View style={styles.wrap}>
      <Text variant="label">{tb.form.parent}</Text>
      <Pressable
        onPress={() => setOpen(o => !o)}
        disabled={disabled}
        accessibilityLabel={tb.form.parentA11y(selectedName)}
        accessibilityHint={disabledReason ?? undefined}
        accessibilityState={{ expanded: open, disabled }}
        pressScale={0.99}
        style={[styles.trigger, disabled && styles.disabled]}
      >
        <CornerDownRight
          size={20}
          color={theme.colors.inkMuted}
          strokeWidth={1.75}
        />
        <View style={styles.triggerText}>
          <Text
            variant="body"
            color={value ? 'ink' : 'inkMuted'}
            numberOfLines={1}
          >
            {selectedName}
          </Text>
        </View>
        {selected ? (
          <Text variant="mono" color="inkMuted">
            {tb.position(selected.row, selected.column)}
          </Text>
        ) : null}
        {open ? (
          <ChevronUp size={20} color={theme.colors.inkMuted} strokeWidth={1.75} />
        ) : (
          <ChevronDown size={20} color={theme.colors.inkMuted} strokeWidth={1.75} />
        )}
      </Pressable>
      <Text variant="caption" color="inkMuted">
        {disabledReason ?? tb.form.parentHint}
      </Text>

      {open && !disabled ? (
        <Animated.View
          entering={FadeIn.duration(motion.fast)}
          style={styles.panel}
        >
          {candidates.length > MAX_RESULTS ? (
            <Field
              label={tb.form.parentSearch}
              placeholder={tb.form.parentSearchPlaceholder}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              returnKeyType="search"
            />
          ) : null}
          <View style={styles.list}>
            <Option
              label={tb.form.parentNone}
              selected={!value}
              onPress={() => pick(null)}
            />
            {results.map(c => (
              <Option
                key={c.id}
                label={c.name}
                code={tb.position(c.row, c.column)}
                swatch={c.color}
                selected={value === c.id}
                onPress={() => pick(c.id)}
              />
            ))}
            {results.length === 0 ? (
              <Text variant="label" color="inkMuted" style={styles.empty}>
                {tb.form.parentEmpty}
              </Text>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

function Option({
  label,
  code,
  swatch,
  selected,
  onPress,
}: {
  label: string;
  code?: string;
  swatch?: string | null;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      haptic="selection"
      accessibilityRole="radio"
      accessibilityLabel={code ? `${label}, ${code}` : label}
      accessibilityState={{ selected, checked: selected }}
      pressScale={0.99}
      style={styles.option}
    >
      <View
        style={[
          styles.swatch,
          { backgroundColor: swatch ?? theme.colors.line },
        ]}
      />
      <Text variant="body" numberOfLines={1} style={styles.optionLabel}>
        {label}
      </Text>
      {code ? (
        <Text variant="mono" color="inkMuted">
          {code}
        </Text>
      ) : null}
      <View style={styles.check}>
        {selected ? (
          <Check size={20} color={theme.colors.accent} strokeWidth={2} />
        ) : null}
      </View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: 6 },
    trigger: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      paddingHorizontal: 14,
      borderRadius: t.radius.control,
      borderWidth: 1,
      borderColor: t.colors.line,
      backgroundColor: t.colors.surfaceSunken,
    },
    triggerText: { flex: 1 },
    disabled: { opacity: 0.6 },
    panel: {
      gap: t.space.md,
      padding: t.space.md,
      marginTop: t.space.xs,
      borderRadius: t.radius.control,
      borderWidth: 1,
      borderColor: t.colors.line,
      backgroundColor: t.colors.bg,
    },
    list: { gap: 2 },
    option: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      paddingHorizontal: t.space.sm,
      borderRadius: t.radius.chip,
    },
    swatch: { width: 6, alignSelf: 'stretch', marginVertical: 10, borderRadius: 3 },
    optionLabel: { flex: 1 },
    check: { width: 20, alignItems: 'center' },
    empty: { paddingVertical: t.space.md, paddingHorizontal: t.space.sm },
  });
