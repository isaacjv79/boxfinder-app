import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import {
  Camera,
  CircleAlert,
  LayoutGrid,
  List,
  Pencil,
  QrCode,
} from 'lucide-react-native';
import { RootNavigation, RootStackParamList } from '../navigation/types';
import type { ContainerWithItems, Item } from '../types';
import { api } from '../services/api';
import { describeApiError } from '../services/errors';
import { isTempId } from '../services/ids';
import { useStore } from '../store/useStore';
import { Theme, useTheme, useThemedStyles } from '../theme';
import { es, t } from '../i18n/es';
import {
  Button,
  EmptyState,
  Header,
  IconButton,
  Screen,
  Skeleton,
  SkeletonText,
  Text,
  useStagger,
  haptics,
  toast,
  errorText,
} from '../ui';
import { BoxLabel, Crumb } from './detail/BoxLabel';
import { ChildBoxCard } from './detail/ChildBoxCard';
import { ItemTile } from './detail/ItemTile';
import { ItemActionsSheet } from './detail/ItemActionsSheet';
import { QrSheet } from './detail/QrSheet';
import { BottomBar, useBottomBarSpace } from './detail/shared';
import { splitPath } from './boxes/boxTree';

const detail = es.detail;

type RouteProps = RouteProp<RootStackParamList, 'ContainerDetail'>;
type Layout = 'grid' | 'list';

// Preferencia de vista: basta con recordarla mientras viva la app.
let preferredLayout: Layout = 'grid';

function loadErrorMessage(error: unknown): string {
  const info = describeApiError(error);
  switch (info.kind) {
    case 'notFound':
      return detail.box.errors.notFound;
    case 'forbidden':
      return detail.box.errors.forbidden;
    case 'network':
    case 'timeout':
      return detail.box.errors.network;
    default:
      return info.message;
  }
}

export const ContainerDetailScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<RootNavigation>();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const bottomSpace = useBottomBarSpace();
  const containerId = route.params.containerId;
  const boxes = useStore(s => s.containers);

  const [container, setContainer] = useState<ContainerWithItems | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [layout, setLayout] = useState<Layout>(preferredLayout);
  const [menuItem, setMenuItem] = useState<Item | null>(null);
  // Escalonado solo en la primera pintura con datos (nunca al volver ni al
  // refrescar). Ref, no estado: apagarlo no necesita otro render.
  const firstPaint = useRef(true);
  const enter = useStagger({ active: firstPaint });
  // Evita cerrar la pantalla si ya hay datos y solo falla el refresco.
  const hasDataRef = useRef(false);

  const loadContainer = useCallback(async () => {
    try {
      const data = await api.getContainer(containerId);
      hasDataRef.current = true;
      setContainer(data);
      setLoadError(null);
    } catch (error) {
      const message = loadErrorMessage(error);
      if (hasDataRef.current) {
        // Se conservan los datos en pantalla; aviso discreto (bug 8).
        toast.show({ message: detail.box.refreshFailed, tone: 'warning' });
      } else {
        setLoadError(message);
      }
    } finally {
      setLoading(false);
    }
  }, [containerId]);

  useFocusEffect(
    useCallback(() => {
      loadContainer();
    }, [loadContainer]),
  );

  useEffect(() => {
    if (container) {
      firstPaint.current = false;
    }
  }, [container]);

  const retry = () => {
    setLoading(true);
    setLoadError(null);
    loadContainer();
  };

  const toggleLayout = () => {
    const next: Layout = layout === 'grid' ? 'list' : 'grid';
    preferredLayout = next;
    haptics.selection();
    setLayout(next);
  };

  const byId = useMemo(() => new Map(boxes.map(b => [b.id, b])), [boxes]);

  // Ruta → migas. Los ids de los ancestros salen de la lista de cajas en
  // memoria (cadena de parentId); si no se conocen, la miga no es pulsable.
  const ancestors = useMemo<Crumb[]>(() => {
    if (!container) {
      return [];
    }
    const names = splitPath(container.path);
    const above = names.slice(0, -1);
    if (above.length === 0) {
      return [];
    }
    const chain: (string | null)[] = [];
    let parentId = container.parentId;
    for (let i = above.length - 1; i >= 0; i--) {
      chain[i] = parentId;
      parentId = parentId ? byId.get(parentId)?.parentId ?? null : null;
    }
    return above.map((name, i) => ({ name, id: chain[i] ?? null }));
  }, [container, byId]);

  const openContainer = (id: string) => {
    // Si la caja ya está en la pila, se vuelve a ella; si no, se apila.
    const state = navigation.getState();
    const index = state.routes.findIndex(
      r =>
        r.name === 'ContainerDetail' &&
        (r.params as { containerId?: string } | undefined)?.containerId === id,
    );
    if (index >= 0 && index < state.index) {
      navigation.pop(state.index - index);
    } else {
      navigation.push('ContainerDetail', { containerId: id });
    }
  };

  // Estable: ItemTile es memo.
  const openItem = useCallback(
    (item: Item) => {
      setMenuItem(null);
      // El artículo de la lista es ligero (miniatura); EditItem trae la foto completa.
      navigation.navigate('EditItem', { item });
    },
    [navigation],
  );

  const deleteItem = async (item: Item) => {
    setMenuItem(null);
    const previous = container;
    setContainer(c =>
      c ? { ...c, items: c.items.filter(i => i.id !== item.id) } : c,
    );
    try {
      await api.deleteItem(item.id, item.containerId || containerId);
      toast.show({
        message: detail.actions.deleted(item.name),
        tone: 'success',
      });
      loadContainer();
    } catch (error) {
      setContainer(previous);
      toast.show({
        message: errorText(detail.actions.deleteFailed, error),
        tone: 'error',
      });
    }
  };

  const addItems = () => {
    if (!container) {
      return;
    }
    navigation.navigate('AddItems', {
      containerId: container.id,
      qrCode: container.qrCode,
    });
  };

  // ---------- Primera carga: esqueletos ----------
  if (loading && !container) {
    return (
      <Screen edges={['top', 'bottom']}>
        <Header title="" back size="compact" showStatus={false} />
        <View
          style={styles.skeleton}
          accessible
          accessibilityLabel={t.common.loading}
          accessibilityState={{ busy: true }}
        >
          <Skeleton height={34} width="70%" />
          <View style={styles.skeletonCard}>
            <Skeleton height={10} radius={0} />
            <View style={styles.skeletonBody}>
              <SkeletonText lines={2} />
            </View>
          </View>
          <View style={styles.skeletonGrid}>
            {[0, 1, 2, 3].map(i => (
              <View key={i} style={styles.skeletonTile}>
                <Skeleton height={150} radius={theme.radius.card} />
                <Skeleton height={14} width="70%" />
              </View>
            ))}
          </View>
        </View>
      </Screen>
    );
  }

  // ---------- Sin datos y con error ----------
  if (!container) {
    return (
      <Screen edges={['top', 'bottom']}>
        <Header title="" back size="compact" showStatus={false} />
        <EmptyState
          icon={CircleAlert}
          title={detail.box.loadFailedTitle}
          message={loadError ?? undefined}
          action={{ label: t.common.retry, onPress: retry }}
          style={styles.fill}
        />
      </Screen>
    );
  }

  const items = container.items ?? [];
  const children = container.children ?? [];
  const qrPending = isTempId(container.id);
  const isEmpty = items.length === 0;
  const grid = layout === 'grid';

  const listHeader = (
    <View style={styles.headerBlock}>
      <Animated.View entering={enter()}>
        <Header
          title={container.name}
          back
          right={
            <>
              <IconButton
                icon={Pencil}
                accessibilityLabel={detail.box.edit}
                onPress={() =>
                  navigation.navigate('EditContainer', { container })
                }
              />
              <IconButton
                icon={QrCode}
                accessibilityLabel={detail.box.showQr}
                onPress={() => setShowQR(true)}
              />
            </>
          }
        />
      </Animated.View>

      <Animated.View entering={enter()}>
        <BoxLabel
          container={container}
          ancestors={ancestors}
          onOpenCrumb={openContainer}
          qrPending={qrPending}
        />
      </Animated.View>

      {children.length > 0 ? (
        <Animated.View entering={enter()} style={styles.section}>
          <View style={styles.sectionHead}>
            <Text variant="heading">{detail.box.children}</Text>
            <Text variant="mono" color="inkMuted">
              {detail.box.count(children.length)}
            </Text>
          </View>
          <FlatList
            data={children}
            horizontal
            keyExtractor={c => c.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carousel}
            style={styles.carouselBleed}
            renderItem={({ item: child }) => (
              <ChildBoxCard
                name={child.name}
                location={child.location}
                color={byId.get(child.id)?.color}
                onPress={() => openContainer(child.id)}
              />
            )}
          />
        </Animated.View>
      ) : null}

      {!isEmpty ? (
        <Animated.View entering={enter()} style={styles.sectionHead}>
          <View style={styles.sectionTitle}>
            <Text variant="heading">{detail.box.items}</Text>
            <Text variant="mono" color="inkMuted">
              {detail.box.count(items.length)}
            </Text>
          </View>
          <IconButton
            icon={grid ? List : LayoutGrid}
            accessibilityLabel={
              grid ? detail.box.showList : detail.box.showGrid
            }
            onPress={toggleLayout}
            variant="tonal"
            iconSize={20}
          />
        </Animated.View>
      ) : null}
    </View>
  );

  return (
    <Screen edges={['top']} padded={false}>
      <FlatList
        key={layout}
        data={items}
        keyExtractor={item => item.id}
        numColumns={grid ? 2 : 1}
        columnWrapperStyle={grid ? styles.columns : undefined}
        ListHeaderComponent={listHeader}
        contentContainerStyle={{ paddingBottom: bottomSpace }}
        removeClippedSubviews
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        renderItem={({ item, index }) => (
          <Animated.View
            entering={enter(index + 3)}
            style={grid ? styles.gridCell : undefined}
          >
            <ItemTile
              item={item}
              layout={layout}
              onOpen={openItem}
              onMore={setMenuItem}
            />
          </Animated.View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={Camera}
            title={detail.box.emptyTitle}
            message={detail.box.emptyMessage}
            action={{
              label: detail.box.addItems,
              onPress: addItems,
              icon: Camera,
            }}
          />
        }
      />

      {!isEmpty ? (
        <BottomBar>
          <Button
            label={detail.box.addItems}
            icon={Camera}
            onPress={addItems}
            fullWidth
          />
        </BottomBar>
      ) : null}

      <QrSheet
        visible={showQR}
        onClose={() => setShowQR(false)}
        name={container.name}
        qrCode={container.qrCode}
        pending={qrPending || !container.qrCode}
      />
      <ItemActionsSheet
        item={menuItem}
        onClose={() => setMenuItem(null)}
        onOpen={openItem}
        onDelete={deleteItem}
      />
    </Screen>
  );
};

const makeStyles = (th: Theme) =>
  StyleSheet.create({
    fill: { flex: 1, justifyContent: 'center' },
    headerBlock: {
      paddingHorizontal: th.space.screen,
      gap: th.space.lg,
      paddingBottom: th.space.md,
    },
    section: { gap: th.space.md },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: th.space.sm,
    },
    carouselBleed: { marginHorizontal: -th.space.screen },
    carousel: { paddingHorizontal: th.space.screen, gap: th.space.md },
    columns: { paddingHorizontal: th.space.screen - (th.space.xs + 2) },
    gridCell: { flex: 1 / 2 },
    skeleton: { gap: th.space.lg, paddingTop: th.space.sm },
    skeletonCard: {
      borderWidth: 1,
      borderColor: th.colors.line,
      borderRadius: th.radius.card,
      overflow: 'hidden',
      backgroundColor: th.colors.surface,
    },
    skeletonBody: { padding: th.space.lg },
    skeletonGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: th.space.lg,
    },
    skeletonTile: { width: '48%', gap: th.space.sm },
  });
