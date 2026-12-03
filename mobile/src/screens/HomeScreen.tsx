import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { CloudOff, Package, Plus, Search } from 'lucide-react-native';
import type { Container } from '../types';
import type { TabNavigation } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useTheme, useThemedStyles, Theme } from '../theme';
import {
  Button,
  EmptyState,
  Header,
  HoldToConfirm,
  Pressable,
  Screen,
  Sheet,
  Skeleton,
  Text,
  useStagger,
  toast,
  errorText,
  joinError,
} from '../ui';
import { es, t } from '../i18n/es';
import { BoxCard, SwipeGroupProvider, useSwipeGroup } from './boxes/BoxCard';
import { BoxSection, groupByLocation } from './boxes/boxTree';

const tb = es.boxes;

/** Pestaña «Cajas»: lista por ubicación, búsqueda arriba, deslizar para editar/borrar. */
export function HomeScreen() {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const navigation = useNavigation<TabNavigation<'Home'>>();
  const containers = useStore(s => s.containers);
  const containersError = useStore(s => s.containersError);
  const loadContainers = useStore(s => s.loadContainers);
  const deleteContainer = useStore(s => s.deleteContainer);
  const updatePendingSyncCount = useStore(s => s.updatePendingSyncCount);
  const swipeGroup = useSwipeGroup();

  const [loaded, setLoaded] = useState(containers.length > 0);
  const [refreshing, setRefreshing] = useState(false);
  const [toDelete, setToDelete] = useState<Container | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Escalonado SOLO en la primera carga con datos; nunca al volver ni al refrescar.
  const stagger = useRef(true);
  const enter = useStagger({ active: stagger });

  // --- Lógica conservada (DESIGN §4) ---

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadContainers().finally(() => {
        if (alive) {
          setLoaded(true);
        }
      });
      updatePendingSyncCount();
      return () => {
        alive = false;
      };
    }, [loadContainers, updatePendingSyncCount]),
  );

  // La sincronización automática de la cola vive en `useQueueAutoSync` (RootNavigator).

  // Error al actualizar con datos en pantalla: aviso breve (una vez por error).
  const lastError = useRef<string | null>(null);
  useEffect(() => {
    if (containersError && containers.length > 0) {
      if (lastError.current !== containersError) {
        toast.show({
          message: joinError(tb.refreshFailed, containersError),
          tone: 'warning',
        });
      }
    }
    lastError.current = containersError;
  }, [containersError, containers.length]);

  useEffect(() => {
    if (loaded && containers.length > 0 && stagger.current) {
      // Tras pintar la primera tanda, ya nada vuelve a escalonarse.
      const id = setTimeout(() => {
        stagger.current = false;
      }, 0);
      return () => clearTimeout(id);
    }
  }, [loaded, containers.length]);

  const onRefresh = async () => {
    swipeGroup.closeAll();
    setRefreshing(true);
    await loadContainers();
    setRefreshing(false);
  };

  // --- Datos derivados ---

  const sections = useMemo(() => groupByLocation(containers), [containers]);
  const withChildren = useMemo(() => {
    const ids = new Set<string>();
    containers.forEach(c => {
      if (c.parentId) {
        ids.add(c.parentId);
      }
    });
    return ids;
  }, [containers]);
  // Índice plano de cada caja (para escalonar solo las 8 primeras).
  const flatIndex = useMemo(() => {
    const map = new Map<string, number>();
    let i = 0;
    sections.forEach(s => s.data.forEach(c => map.set(c.id, i++)));
    return map;
  }, [sections]);

  // --- Acciones ---

  const openNew = () => navigation.navigate('NewContainer');
  // Estables: BoxCard es memo.
  const openBox = useCallback(
    (c: Container) =>
      navigation.navigate('ContainerDetail', { containerId: c.id }),
    [navigation],
  );
  const editBox = useCallback(
    (c: Container) => navigation.navigate('EditContainer', { container: c }),
    [navigation],
  );

  const confirmDelete = async () => {
    if (!toDelete || deleting) {
      return;
    }
    const target = toDelete;
    setDeleting(true);
    try {
      await deleteContainer(target.id);
      setToDelete(null);
      toast.show({ message: tb.deleted(target.name), tone: 'neutral' });
    } catch (error) {
      toast.show({
        message: errorText(tb.deleteFailed, error),
        tone: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  // --- Render ---

  const renderItem = ({ item }: { item: Container }) => {
    const index = flatIndex.get(item.id) ?? 0;
    const card = (
      <BoxCard
        container={item}
        hasChildren={withChildren.has(item.id)}
        onOpen={openBox}
        onEdit={editBox}
        onDelete={setToDelete}
      />
    );
    return (
      <Animated.View
        entering={index < 8 ? enter(index + 1) : undefined}
      >
        {card}
      </Animated.View>
    );
  };

  const renderSectionHeader = ({ section }: { section: BoxSection }) => (
    <View style={styles.sectionHeader} accessibilityRole="header">
      <Text variant="label" color="inkMuted" style={styles.sectionTitle}>
        {section.column && section.row
          ? t.common.place(section.row, section.column)
          : tb.noLocation}
      </Text>
      <Text variant="mono" color="inkMuted">
        {tb.sectionCount(section.data.length)}
      </Text>
    </View>
  );

  // Vacío: una sola acción (la del estado vacío); sin «Nueva» ni buscador.
  const isEmpty = loaded && containers.length === 0;
  const header = (
    <View>
      <Header
        title={tb.title}
        eyebrow={
          loaded && containers.length > 0
            ? tb.count(containers.length)
            : undefined
        }
        right={
          isEmpty ? undefined : (
            <Button
              label={tb.newBox}
              icon={Plus}
              size="sm"
              onPress={openNew}
              accessibilityHint={tb.newBoxA11y}
              testID="home-new-box"
            />
          )
        }
      />
      {isEmpty ? null : (
        <Pressable
          onPress={() => navigation.navigate('SearchTab')}
          accessibilityRole="search"
          accessibilityLabel={tb.searchA11y}
          accessibilityHint={tb.searchHint}
          pressScale={0.99}
          style={styles.search}
        >
          <Search size={20} color={theme.colors.inkMuted} strokeWidth={1.75} />
          <Text color="inkFaint" numberOfLines={1}>
            {tb.searchPlaceholder}
          </Text>
        </Pressable>
      )}
    </View>
  );

  let empty: React.ReactElement | null = null;
  if (!loaded) {
    empty = <SkeletonList />;
  } else if (containersError) {
    empty = (
      <EmptyState
        icon={CloudOff}
        title={tb.errorTitle}
        message={containersError}
        action={{ label: t.common.retry, onPress: onRefresh }}
      />
    );
  } else {
    empty = (
      <EmptyState
        icon={Package}
        title={tb.emptyTitle}
        message={tb.emptyMessage}
        action={{ label: tb.createFirst, onPress: openNew, icon: Plus }}
      />
    );
  }

  return (
    <Screen padded={false}>
      <SwipeGroupProvider value={swipeGroup}>
        <SectionList
          sections={sections}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          ListFooterComponent={
            containers.length > 0 ? (
              <Button
                label={tb.addAnother}
                icon={Plus}
                variant="secondary"
                onPress={openNew}
                fullWidth
                style={styles.footer}
              />
            ) : null
          }
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          onScrollBeginDrag={swipeGroup.closeAll}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.accent}
              colors={[theme.colors.accent]}
            />
          }
        />
      </SwipeGroupProvider>

      <Sheet
        visible={!!toDelete}
        onClose={() => !deleting && setToDelete(null)}
        title={toDelete ? tb.deleteTitle(toDelete.name) : ''}
      >
        <View style={styles.sheetBody}>
          <Text color="inkMuted">
            {tb.deleteMessage(toDelete?.itemCount ?? 0)}
          </Text>
          <HoldToConfirm
            label={tb.holdToDelete}
            onConfirm={confirmDelete}
            disabled={deleting}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

/** Primera carga: forma de las tarjetas en vez de un indicador a pantalla completa. */
function SkeletonList() {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.skeletons} accessibilityLabel={tb.loading}>
      <Skeleton width={140} height={14} />
      {[0, 1, 2, 3].map(i => (
        <View key={i} style={styles.skeletonCard}>
          <Skeleton width="60%" height={18} />
          <Skeleton width="35%" height={12} />
        </View>
      ))}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    list: {
      paddingHorizontal: theme.space.screen,
      paddingBottom: theme.space.huge * 2,
      flexGrow: 1,
    },
    search: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space.md,
      paddingHorizontal: 14,
      marginTop: theme.space.xs,
      marginBottom: theme.space.sm,
      borderRadius: theme.radius.control,
      borderWidth: 1,
      borderColor: theme.colors.line,
      backgroundColor: theme.colors.surfaceSunken,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      paddingTop: theme.space.xl,
      paddingBottom: theme.space.sm,
    },
    sectionTitle: { flex: 1 },
    footer: { marginTop: theme.space.lg },
    sheetBody: { gap: theme.space.lg, paddingBottom: theme.space.sm },
    skeletons: { gap: theme.space.sm, paddingTop: theme.space.xl },
    skeletonCard: {
      gap: theme.space.sm,
      padding: theme.space.lg,
      borderRadius: theme.radius.card,
      borderWidth: 1,
      borderColor: theme.colors.line,
      backgroundColor: theme.colors.surface,
    },
  });
