import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import {useNavigation, useFocusEffect} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList, Item} from '../types';
import {api} from '../services/api';
import {describeApiError} from '../services/errors';
import {HIT_SLOP} from '../components/hitSlop';
import {RefreshErrorBanner} from '../components/RefreshErrorBanner';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/** Días de calendario entre la fecha y hoy (hora local). */
export function calendarDaysAgo(date: Date, now: Date = new Date()): number {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // round: absorbe el cambio de horario de verano (23 o 25 h).
  return Math.round((today.getTime() - start.getTime()) / MS_PER_DAY);
}

export function formatBorrowedDate(dateString: string | null, now: Date = new Date()): string {
  if (!dateString) {
    return '';
  }
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    return '';
  }
  const days = calendarDaysAgo(date, now);
  if (days <= 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  if (days < 7) return `Hace ${days} días`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? 'Hace 1 semana' : `Hace ${weeks} semanas`;
  }
  return date.toLocaleDateString();
}

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export const BorrowedItemsScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBorrowedItems = useCallback(async () => {
    try {
      const data = await api.getBorrowedItems();
      setItems(data);
      setError(null);
    } catch (err) {
      setError(describeApiError(err).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadBorrowedItems();
    }, [loadBorrowedItems]),
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadBorrowedItems();
  };

  const handleReturnItem = (item: Item) => {
    Alert.alert(
      'Devolver artículo',
      `¿${item.borrowedTo || 'La persona'} devolvió "${item.name}"?`,
      [
        {text: 'Cancelar', style: 'cancel'},
        {
          text: 'Sí, devuelto',
          onPress: async () => {
            try {
              await api.returnItem(item.id);
              loadBorrowedItems();
              Alert.alert('Listo', 'Artículo marcado como devuelto');
            } catch (err) {
              Alert.alert(
                'No se pudo actualizar el artículo',
                describeApiError(err).message,
              );
            }
          },
        },
      ],
    );
  };

  const renderItem = ({item}: {item: Item}) => (
    <TouchableOpacity
      style={styles.itemCard}
      onPress={() => navigation.navigate('EditItem', {item})}
      accessibilityRole="button"
      accessibilityLabel={item.name}>
      {item.thumbnailUrl || item.imageUrl ? (
        <Image
          source={{uri: item.thumbnailUrl || item.imageUrl}}
          style={styles.itemImage}
        />
      ) : (
        <View style={[styles.itemImage, styles.imagePlaceholder]}>
          <Text>📷</Text>
        </View>
      )}
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.borrowedInfo}>
          <Text style={styles.borrowedTo}>
            Prestado a: <Text style={styles.borrowedName}>{item.borrowedTo}</Text>
          </Text>
          {!!item.borrowedAt && (
            <Text style={styles.borrowedDate}>
              {formatBorrowedDate(item.borrowedAt)}
            </Text>
          )}
        </View>
        <Text style={styles.itemLocation} numberOfLines={1}>
          📍 {item.containerName}
        </Text>
        {!!item.borrowedNote && (
          <Text style={styles.borrowedNote} numberOfLines={1}>
            💬 {item.borrowedNote}
          </Text>
        )}
      </View>
      <TouchableOpacity
        style={styles.returnButton}
        onPress={() => handleReturnItem(item)}
        accessibilityRole="button"
        accessibilityLabel={`Marcar ${item.name} como devuelto`}>
        <Text style={styles.returnButtonText}>✓</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#e94560" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Volver">
          <Text style={styles.backButtonText}>{'<'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Artículos prestados</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Stats */}
      {items.length > 0 && (
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{items.length}</Text>
            <Text style={styles.statLabel}>
              {items.length === 1 ? 'artículo' : 'artículos'}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {new Set(items.map(i => i.borrowedTo)).size}
            </Text>
            <Text style={styles.statLabel}>
              {new Set(items.map(i => i.borrowedTo)).size === 1
                ? 'persona'
                : 'personas'}
            </Text>
          </View>
        </View>
      )}

      {/* Items List */}
      <RefreshErrorBanner error={error} hasData={items.length > 0} onRetry={handleRefresh} />
      <FlatList
        data={items}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.listContent,
          items.length === 0 && styles.listContentEmpty,
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#e94560"
          />
        }
        ListEmptyComponent={
          error ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>⚠️</Text>
              <Text style={styles.emptyTitle}>
                No se pudieron cargar los préstamos
              </Text>
              <Text style={styles.emptyText}>{error}</Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={handleRefresh}
                accessibilityRole="button">
                <Text style={styles.retryButtonText}>Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🎉</Text>
              <Text style={styles.emptyTitle}>Sin préstamos</Text>
              <Text style={styles.emptyText}>
                No tienes artículos prestados. Cuando prestes algo, aparecerá
                aquí para que no lo olvides.
              </Text>
            </View>
          )
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#16213e',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#16213e',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
  },
  statItem: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  statNumber: {
    color: '#e94560',
    fontSize: 28,
    fontWeight: 'bold',
  },
  statLabel: {
    color: '#888',
    fontSize: 12,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#0f3460',
  },
  listContent: {
    padding: 16,
  },
  listContentEmpty: {
    flexGrow: 1,
  },
  imagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryButton: {
    marginTop: 20,
    backgroundColor: '#e94560',
    paddingHorizontal: 30,
    paddingVertical: 14,
    borderRadius: 12,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#e94560',
  },
  itemImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#0f3460',
    marginRight: 12,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  borrowedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  borrowedTo: {
    color: '#888',
    fontSize: 13,
  },
  borrowedName: {
    color: '#e94560',
    fontWeight: '600',
  },
  borrowedDate: {
    color: '#666',
    fontSize: 11,
  },
  itemLocation: {
    color: '#666',
    fontSize: 12,
  },
  borrowedNote: {
    color: '#888',
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 2,
  },
  returnButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0f3460',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  returnButtonText: {
    color: '#4ade80',
    fontSize: 20,
    fontWeight: 'bold',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyIcon: {
    fontSize: 60,
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptyText: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
  },
});
