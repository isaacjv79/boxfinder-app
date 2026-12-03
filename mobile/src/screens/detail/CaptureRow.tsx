import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  EntryExitAnimationFunction,
  FadeIn,
  withTiming,
} from 'react-native-reanimated';
import { RotateCcw, X } from 'lucide-react-native';
import { Theme, motion, useThemedStyles } from '../../theme';
import { Button, Chip, IconButton, Pressable, Skeleton, Text } from '../../ui';
import { es } from '../../i18n/es';
import type { Item } from '../../types';

const detail = es.detail;

export type CaptureStatus =
  | 'queued'
  | 'uploading'
  | 'identifying'
  | 'done'
  | 'error'
  | 'removing';

export type CaptureRowData = {
  /** Id local de la fila (no depende de la uri ni del índice). */
  localId: string;
  imageUri: string;
  status: CaptureStatus;
  item?: Item;
  error?: string;
};

/**
 * Llegada de una foto a la tira: baja desde los botones de captura con escala
 * 0.96 → 1 y fundido. Con «Reducir movimiento», solo el fundido.
 */
export function photoArrival(reduced: boolean): EntryExitAnimationFunction {
  const duration = motion.sheet;
  const easing = motion.easeOut;
  return () => {
    'worklet';
    return {
      initialValues: {
        opacity: 0,
        transform: [
          { translateY: reduced ? 0 : -24 },
          { scale: reduced ? 1 : 0.96 },
        ],
      },
      animations: {
        opacity: withTiming(1, { duration, easing }),
        transform: [
          { translateY: withTiming(0, { duration, easing }) },
          { scale: withTiming(1, { duration, easing }) },
        ],
      },
    };
  };
}

type Props = {
  row: CaptureRowData;
  onRetry: (localId: string) => void;
  onRemove: (row: CaptureRowData) => void;
  onOpen: (item: Item) => void;
};

export function CaptureRow({ row, onRetry, onRemove, onOpen }: Props) {
  const styles = useThemedStyles(makeStyles);
  const busy =
    row.status === 'uploading' ||
    row.status === 'identifying' ||
    row.status === 'removing';
  const item = row.status === 'done' ? row.item : undefined;

  const statusLabel =
    row.status === 'queued'
      ? detail.add.queued
      : row.status === 'uploading'
      ? detail.add.uploading
      : row.status === 'identifying'
      ? detail.add.identifying
      : null;

  const body = (
    <>
      <Image
        source={{ uri: row.imageUri }}
        style={[
          styles.thumb,
          !item && row.status !== 'error' && styles.thumbDim,
        ]}
        accessibilityIgnoresInvertColors
      />
      <View style={styles.info}>
        {item ? (
          <Animated.View
            entering={FadeIn.duration(motion.base).easing(motion.easeOut)}
            style={styles.done}
          >
            <Text variant="bodyStrong" numberOfLines={2}>
              {item.name}
            </Text>
            {item.aiTags?.length || item.category ? (
              <View style={styles.chips}>
                {item.category ? (
                  <Chip
                    label={
                      detail.item.categories[item.category] ?? item.category
                    }
                  />
                ) : null}
                {(item.aiTags ?? []).slice(0, 2).map(tag => (
                  <Chip key={tag} label={tag} />
                ))}
              </View>
            ) : null}
          </Animated.View>
        ) : row.status === 'error' ? (
          <View style={styles.errorBox}>
            <Text variant="caption" color="danger" numberOfLines={3}>
              {row.error}
            </Text>
            <Button
              label={detail.add.retry}
              icon={RotateCcw}
              size="sm"
              variant="secondary"
              onPress={() => onRetry(row.localId)}
            />
          </View>
        ) : (
          <View
            style={styles.pending}
            accessible
            accessibilityLiveRegion="polite"
            accessibilityLabel={statusLabel ?? undefined}
          >
            <Skeleton height={16} width="70%" />
            <Text variant="mono" color="inkMuted">
              {statusLabel}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.removeSpace} />
    </>
  );

  return (
    <View style={styles.row}>
      {item ? (
        <Pressable
          onPress={() => onOpen(item)}
          accessibilityRole="button"
          accessibilityLabel={detail.add.rowA11y(item.name)}
          style={styles.card}
        >
          {body}
        </Pressable>
      ) : (
        <View style={styles.card}>{body}</View>
      )}
      <IconButton
        icon={X}
        accessibilityLabel={
          item ? detail.add.removeItem(item.name) : detail.add.remove
        }
        onPress={() => onRemove(row)}
        disabled={busy}
        color="inkMuted"
        iconSize={20}
        style={styles.remove}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { marginBottom: t.space.sm },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      padding: t.space.sm,
      borderWidth: 1,
      borderColor: t.colors.line,
      borderRadius: t.radius.card,
      backgroundColor: t.colors.surface,
      minHeight: 88,
    },
    thumb: {
      width: 72,
      height: 72,
      borderRadius: t.radius.control,
      backgroundColor: t.colors.surfaceSunken,
    },
    thumbDim: { opacity: 0.6 },
    info: { flex: 1, justifyContent: 'center' },
    done: { gap: t.space.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.xs },
    pending: { gap: t.space.sm },
    errorBox: { gap: t.space.sm, alignItems: 'flex-start' },
    removeSpace: { width: 32 },
    remove: { position: 'absolute', right: t.space.xs, top: t.space.xs },
  });
