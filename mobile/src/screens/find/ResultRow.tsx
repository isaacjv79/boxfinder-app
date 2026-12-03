import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Handshake, Package } from 'lucide-react-native';
import { Item } from '../../types';
import { Theme, useTheme, useThemedStyles, TOUCH_MIN } from '../../theme';
import { Pressable, Skeleton, SkeletonText, Text, Thumb, formatLocation } from '../../ui';
import { es } from '../../i18n/es';
import { itemThumb } from '../items';

const find = es.find;

const t = find.search;
const THUMB = 56;

/**
 * Fila de resultado. Dos zonas hermanas (nunca un botón dentro de otro, bug 9):
 * la principal abre el artículo; «Ver caja» abre la caja.
 */
function ResultRowBase({
  item,
  onOpenItem,
  onOpenBox,
}: {
  item: Item;
  onOpenItem: (item: Item) => void;
  onOpenBox: (item: Item) => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const uri = itemThumb(item);
  const location = formatLocation(item.containerLocation);

  return (
    <View style={styles.row}>
      <Pressable
        style={styles.main}
        onPress={() => onOpenItem(item)}
        accessibilityLabel={t.rowA11y(
          item.name,
          item.containerLocation,
          item.containerName,
          item.isBorrowed,
        )}
        accessibilityHint={t.rowHint}
      >
        <Thumb uri={uri} size={THUMB} radius="chip" />
        <View style={styles.text}>
          <Text variant="bodyStrong" numberOfLines={2}>
            {item.name}
          </Text>
          {/* Ruta: posición en mono (como en todas las cajas) › nombre de la caja. */}
          <Text variant="caption" color="inkMuted" numberOfLines={1}>
            {location ? (
              <Text variant="mono" color="inkMuted">
                {location}
              </Text>
            ) : null}
            {location ? ' › ' : ''}
            {item.containerName}
          </Text>
          {item.isBorrowed ? (
            <View style={styles.lent}>
              <Handshake size={14} color={theme.colors.warning} strokeWidth={1.75} />
              <Text variant="caption" color="ink" numberOfLines={1}>
                {item.borrowedTo ? t.borrowedTo(item.borrowedTo) : t.borrowed}
              </Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        style={styles.boxAction}
        onPress={() => onOpenBox(item)}
        accessibilityLabel={t.viewBoxA11y(item.containerName)}
        hitSlop={{ top: 6, bottom: 6 }}
      >
        <Package size={18} color={theme.colors.ink} strokeWidth={1.75} />
        <Text variant="caption" color="ink">
          {t.viewBox}
        </Text>
      </Pressable>
    </View>
  );
}

/** Esqueleto de fila para la carga (mismas medidas que la fila real). */
export function ResultRowSkeleton() {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <Skeleton width={THUMB} height={THUMB} />
        <SkeletonText lines={2} style={styles.text} />
      </View>
    </View>
  );
}

/** Memo: con callbacks estables, teclear no repinta las filas que no cambian. */
export const ResultRow = memo(ResultRowBase);

const makeStyles = (th: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: th.space.sm,
      paddingVertical: th.space.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: th.colors.line,
    },
    main: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: th.space.md,
      minHeight: TOUCH_MIN,
    },
    text: { flex: 1, gap: 2 },
    lent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: th.space.xs,
      alignSelf: 'flex-start',
      marginTop: th.space.xs,
      paddingHorizontal: th.space.sm,
      paddingVertical: 2,
      borderRadius: th.radius.chip,
      backgroundColor: th.colors.surfaceSunken,
    },
    boxAction: {
      minWidth: 56,
      minHeight: TOUCH_MIN,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      paddingHorizontal: th.space.xs,
      borderRadius: th.radius.control,
      borderWidth: 1,
      borderColor: th.colors.line,
      backgroundColor: th.colors.surface,
    },
  });
