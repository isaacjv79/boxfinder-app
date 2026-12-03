import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated, {
  FadeOut,
  useReducedMotion,
} from 'react-native-reanimated';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { CircleAlert, HandHeart } from 'lucide-react-native';
import { Item } from '../types';
import { RootNavigation } from '../navigation/types';
import { api } from '../services/api';
import { describeApiError } from '../services/errors';
import { es, t as common } from '../i18n/es';
import { Theme, motion, useTheme, useThemedStyles, TOUCH_MIN } from '../theme';
import {
  Button,
  EmptyState,
  Header,
  OfflineNote,
  Pressable,
  Screen,
  Skeleton,
  Text,
  useStagger,
  exitMs,
  layoutTransition,
  haptics,
  toast,
  useSyncStatus,
  Thumb,
  errorText,
  joinError,
  formatBorrowedDate,
} from '../ui';
import { Avatar } from './people/Avatar';
import { itemThumb } from './items';

const people = es.people;

const t = people.borrowed;
type Group = { person: string; items: Item[] };

function groupByPerson(items: Item[]): Group[] {
  const map = new Map<string, Item[]>();
  for (const item of items) {
    const key = item.borrowedTo?.trim() || '';
    const list = map.get(key);
    if (list) {
      list.push(item);
    } else {
      map.set(key, [item]);
    }
  }
  return Array.from(map.entries())
    .map(([person, list]) => ({ person, items: list }))
    .sort((a, b) => {
      // Sin nombre al final; el resto por nombre.
      if (!a.person) return 1;
      if (!b.person) return -1;
      return a.person.localeCompare(b.person);
    });
}

export const BorrowedItemsScreen: React.FC = () => {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const navigation = useNavigation<RootNavigation>();
  const { isOffline } = useSyncStatus();

  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [returningId, setReturningId] = useState<string | null>(null);
  const hasDataRef = useRef(false);
  // El escalonado de entrada solo ocurre en la primera carga.
  const firstLoadRef = useRef(true);
  const enter = useStagger({ active: firstLoadRef });

  const load = useCallback(async () => {
    try {
      const data = await api.getBorrowedItems();
      hasDataRef.current = true;
      setItems(data);
      setError(null);
    } catch (err) {
      const message = describeApiError(err).message;
      setError(message);
      // Con datos en pantalla se conservan y solo se avisa, sin bloquear.
      if (hasDataRef.current) {
        toast.show({
          message: joinError(t.refreshError, message),
          tone: 'warning',
        });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  React.useEffect(() => {
    if (!loading) {
      firstLoadRef.current = false;
    }
  }, [loading]);

  const handleRefresh = () => {
    setRefreshing(true);
    load();
  };

  const handleReturn = useCallback(async (item: Item) => {
    setReturningId(item.id);
    try {
      await api.returnItem(item.id);
      haptics.success();
      // La fila sale con transición de layout; no hace falta recargar.
      setItems(prev => prev.filter(i => i.id !== item.id));
      toast.show({
        message: t.returnedToast(item.name),
        tone: 'success',
      });
    } catch (err) {
      haptics.warning();
      toast.show({
        message: errorText(t.returnError, err),
        tone: 'error',
      });
    } finally {
      setReturningId(null);
    }
  }, []);

  const openItem = useCallback(
    (item: Item) => navigation.navigate('EditItem', { item }),
    [navigation],
  );

  const groups = useMemo(() => groupByPerson(items), [items]);
  const personCount = groups.length;
  const layout = layoutTransition(reduced);
  const exiting = FadeOut.duration(exitMs(motion.fast));


  const renderBody = () => {
    if (loading) {
      return (
        <View style={styles.skeletons}>
          <Skeleton width={160} height={20} />
          <Skeleton height={96} radius={theme.radius.card} />
          <Skeleton height={96} radius={theme.radius.card} />
        </View>
      );
    }
    if (error && items.length === 0) {
      return (
        <EmptyState
          icon={CircleAlert}
          title={t.errorTitle}
          message={error}
          action={{ label: common.common.retry, onPress: handleRefresh }}
        />
      );
    }
    if (items.length === 0) {
      return (
        <EmptyState
          icon={HandHeart}
          title={t.emptyTitle}
          message={t.emptyMessage}
        />
      );
    }
    return (
      <>
        <Animated.View
          entering={enter()}
          layout={layout}
          style={styles.summary}
          accessible
          accessibilityLabel={t.summaryLabel(items.length, personCount)}
        >
          <View style={styles.stat}>
            <Text variant="title" style={styles.number}>
              {items.length}
            </Text>
            <Text variant="label" color="inkMuted">
              {t.articles(items.length)}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text variant="title" style={styles.number}>
              {personCount}
            </Text>
            <Text variant="label" color="inkMuted">
              {t.persons(personCount)}
            </Text>
          </View>
        </Animated.View>

        {isOffline ? (
          <OfflineNote message={t.needsNetwork} />
        ) : null}

        {groups.map(group => (
          <Animated.View
            key={group.person || '__none__'}
            entering={enter()}
            layout={layout}
            exiting={exiting}
            style={styles.group}
          >
            <View style={styles.personRow}>
              <Avatar
                name={group.person || t.unknownPerson}
                size={36}
              />
              <View style={styles.flex}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {group.person || t.unknownPerson}
                </Text>
                <Text variant="caption" color="inkMuted">
                  {t.itemsCount(group.items.length)}
                </Text>
              </View>
            </View>
            <View style={styles.list}>
              {group.items.map((item, index) => (
                <Animated.View
                  key={item.id}
                  layout={layout}
                  exiting={exiting}
                  style={index > 0 ? styles.itemDivider : undefined}
                >
                  <ItemRow
                    item={item}
                    onOpen={openItem}
                    onReturn={handleReturn}
                    busy={returningId === item.id}
                    disabled={isOffline || returningId !== null}
                  />
                </Animated.View>
              ))}
            </View>
          </Animated.View>
        ))}
      </>
    );
  };

  return (
    <Screen
      scroll
      contentStyle={styles.content}
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.inkMuted}
          />
        ),
      }}
    >
      <Header title={t.title} subtitle={t.subtitle} />
      {renderBody()}
    </Screen>
  );
};

const ItemRow = memo(function ItemRow({
  item,
  onOpen,
  onReturn,
  busy,
  disabled,
}: {
  item: Item;
  onOpen: (item: Item) => void;
  onReturn: (item: Item) => void;
  busy: boolean;
  disabled: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const uri = itemThumb(item);
  const when = formatBorrowedDate(item.borrowedAt);
  return (
    <View style={styles.item}>
      <Pressable
        onPress={() => onOpen(item)}
        accessibilityRole="button"
        accessibilityLabel={`${t.openItem(item.name)}. ${t.inBox(
          item.containerName,
        )}${when ? `. ${when}` : ''}`}
        style={styles.itemMain}
      >
        <Thumb uri={uri} size={64} />
        <View style={styles.itemText}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {item.name}
          </Text>
          <Text variant="label" color="inkMuted" numberOfLines={1}>
            {t.inBox(item.containerName)}
          </Text>
          {item.borrowedNote ? (
            <Text variant="label" color="inkMuted" numberOfLines={2}>
              {item.borrowedNote}
            </Text>
          ) : null}
          {when ? (
            <Text variant="caption" color="inkMuted">
              {when}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <Button
        label={t.returned}
        variant="secondary"
        size="sm"
        onPress={() => onReturn(item)}
        loading={busy}
        disabled={disabled}
        accessibilityHint={t.returnLabel(item.name)}
        style={styles.returnButton}
      />
    </View>
  );
});

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    content: { gap: theme.space.xl, paddingBottom: theme.space.xxxl, flexGrow: 1 },
    flex: { flex: 1 },
    skeletons: { gap: theme.space.lg },
    summary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space.xl,
    },
    stat: { flexDirection: 'row', alignItems: 'baseline', gap: theme.space.sm },
    number: { fontFamily: theme.fonts.mono, fontVariant: ['tabular-nums'] },
    statDivider: {
      width: 1,
      height: 20,
      backgroundColor: theme.colors.line,
    },
    group: { gap: theme.space.md },
    personRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space.md,
    },
    list: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.line,
      borderRadius: theme.radius.card,
      overflow: 'hidden',
    },
    itemDivider: { borderTopWidth: 1, borderTopColor: theme.colors.line },
    item: { padding: theme.space.md, gap: theme.space.md },
    itemMain: {
      flexDirection: 'row',
      gap: theme.space.md,
      minHeight: TOUCH_MIN,
    },
    itemText: { flex: 1, gap: 2 },
    returnButton: { alignSelf: 'flex-end' },
  });
