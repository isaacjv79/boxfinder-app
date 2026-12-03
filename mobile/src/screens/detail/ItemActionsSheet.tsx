import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Pencil } from 'lucide-react-native';
import { Theme, useThemedStyles } from '../../theme';
import { Button, HoldToConfirm, Sheet, Text, Thumb } from '../../ui';
import { es } from '../../i18n/es';
import type { Item } from '../../types';
import { itemThumb } from '../items';

const detail = es.detail;

type Props = {
  item: Item | null;
  onClose: () => void;
  onOpen: (item: Item) => void;
  onDelete: (item: Item) => void;
};

/** Menú contextual del artículo: abrir o borrar manteniendo presionado. */
export function ItemActionsSheet({ item, onClose, onOpen, onDelete }: Props) {
  const styles = useThemedStyles(makeStyles);
  // Se conserva el último artículo mientras la hoja sale.
  const [shown, setShown] = React.useState<Item | null>(item);
  React.useEffect(() => {
    if (item) {
      setShown(item);
    }
  }, [item]);

  const uri = shown ? itemThumb(shown) : '';

  return (
    <Sheet visible={!!item} onClose={onClose} title={shown?.name}>
      {shown ? (
        <View style={styles.wrap}>
          <View style={styles.row}>
            <Thumb
              uri={uri}
              size={56}
              accessibilityLabel={detail.tile.photoA11y(shown.name)}
            />
            <View style={styles.text}>
              {shown.description ? (
                <Text variant="caption" color="inkMuted" numberOfLines={3}>
                  {shown.description}
                </Text>
              ) : null}
            </View>
          </View>
          <Button
            label={detail.actions.open}
            icon={Pencil}
            variant="secondary"
            fullWidth
            onPress={() => onOpen(shown)}
          />
          <HoldToConfirm
            label={detail.actions.holdToDelete}
            onConfirm={() => onDelete(shown)}
          />
        </View>
      ) : null}
    </Sheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.md, paddingBottom: t.space.sm },
    row: { flexDirection: 'row', gap: t.space.md, alignItems: 'center' },
    text: { flex: 1 },
  });
