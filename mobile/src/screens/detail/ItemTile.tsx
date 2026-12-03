import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ellipsis } from 'lucide-react-native';
import { Theme, useThemedStyles } from '../../theme';
import { IconButton, Pressable, Text, Thumb } from '../../ui';
import { es } from '../../i18n/es';
import type { Item } from '../../types';
import { itemThumb } from '../items';

const detail = es.detail;

type Props = {
  item: Item;
  layout: 'grid' | 'list';
  onOpen: (item: Item) => void;
  /** Abre el menú de acciones (editar, borrar). Visible: nada escondido en long-press. */
  onMore: (item: Item) => void;
};

/**
 * Artículo en la caja. La foto manda; debajo, nombre y una línea de contexto.
 * El botón «…» y las acciones del lector de pantalla dan acceso a borrar.
 */
function ItemTileBase({ item, layout, onOpen, onMore }: Props) {
  const styles = useThemedStyles(makeStyles);
  const uri = itemThumb(item);
  const grid = layout === 'grid';
  const category = item.category
    ? detail.item.categories[item.category] ?? item.category
    : null;
  const context = item.isBorrowed
    ? item.borrowedTo
      ? detail.tile.borrowedTo(item.borrowedTo)
      : detail.tile.borrowed
    : category;

  const photo = grid ? (
    <Thumb uri={uri} radius="none" />
  ) : (
    <Thumb uri={uri} size={64} />
  );

  const label = [item.name, context].filter(Boolean).join(', ');

  return (
    <View style={grid ? styles.gridCell : styles.listCell}>
      <Pressable
        onPress={() => onOpen(item)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={detail.actions.open}
        accessibilityActions={[
          { name: 'activate' },
          { name: 'delete', label: detail.tile.deleteAction },
        ]}
        onAccessibilityAction={e => {
          if (e.nativeEvent.actionName === 'delete') {
            onMore(item);
          } else {
            onOpen(item);
          }
        }}
        style={grid ? styles.gridCard : styles.listCard}
      >
        {photo}
        <View style={grid ? styles.gridInfo : styles.listInfo}>
          <Text variant="label" numberOfLines={2}>
            {item.name}
          </Text>
          {context ? (
            <Text
              variant="caption"
              color={item.isBorrowed ? 'warning' : 'inkMuted'}
              numberOfLines={1}
            >
              {context}
            </Text>
          ) : null}
        </View>
        {/* Hueco para el botón «…», que va fuera del pulsable (no se anidan botones). */}
        <View style={grid ? styles.gridMoreSpace : styles.listMoreSpace} />
      </Pressable>
      <IconButton
        icon={Ellipsis}
        accessibilityLabel={detail.tile.more(item.name)}
        onPress={() => onMore(item)}
        color="inkMuted"
        style={grid ? styles.gridMore : styles.listMore}
      />
    </View>
  );
}

/** Memo: con `onOpen`/`onMore` estables, solo se repinta el artículo que cambia. */
export const ItemTile = memo(ItemTileBase);

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    gridCell: { flex: 1, margin: t.space.xs + 2 },
    gridCard: {
      flex: 1,
      borderWidth: 1,
      borderColor: t.colors.line,
      borderRadius: t.radius.card,
      backgroundColor: t.colors.surface,
      overflow: 'hidden',
    },
    gridInfo: {
      paddingTop: t.space.md,
      paddingHorizontal: t.space.md,
      paddingRight: 44,
      gap: 2,
      minHeight: 60,
    },
    gridMoreSpace: { height: t.space.md },
    gridMore: { position: 'absolute', right: 0, bottom: t.space.xs },
    listCell: { marginHorizontal: t.space.screen, marginBottom: t.space.sm },
    listCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      padding: t.space.sm,
      borderWidth: 1,
      borderColor: t.colors.line,
      borderRadius: t.radius.card,
      backgroundColor: t.colors.surface,
    },
    listInfo: { flex: 1, gap: 2 },
    listMoreSpace: { width: 36 },
    listMore: {
      position: 'absolute',
      right: t.space.xs,
      top: 0,
      bottom: 0,
      height: 'auto',
    },
  });
