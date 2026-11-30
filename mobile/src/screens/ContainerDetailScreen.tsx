import React, {useState, useCallback, useRef} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {useRoute, useNavigation, RouteProp, useFocusEffect} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import QRCode from 'react-native-qrcode-svg';
import {RootStackParamList, ContainerWithItems, Item, ContainerChild} from '../types';
import {api, isFromCache} from '../services/api';
import {describeApiError} from '../services/errors';
import {isTempId} from '../services/ids';
import {HIT_SLOP} from '../components/hitSlop';

type RouteProps = RouteProp<RootStackParamList, 'ContainerDetail'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

function loadErrorMessage(error: unknown): string {
  const info = describeApiError(error);
  switch (info.kind) {
    case 'notFound':
      return 'Esta caja ya no existe o fue eliminada.';
    case 'forbidden':
      return 'Esta caja pertenece a otro usuario o a un equipo al que no perteneces.';
    case 'network':
    case 'timeout':
      return 'Sin conexión o el servidor no responde. Intenta de nuevo.';
    default:
      return info.message;
  }
}

export const ContainerDetailScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();
  const containerId = route.params.containerId;
  const [container, setContainer] = useState<ContainerWithItems | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [showQR, setShowQR] = useState(false);
  // Evita cerrar la pantalla si ya hay datos y solo falla el refresco.
  const hasDataRef = useRef(false);

  const loadContainer = useCallback(async () => {
    try {
      const data = await api.getContainer(containerId);
      hasDataRef.current = true;
      setContainer(data);
      setFromCache(isFromCache(data));
      setLoadError(null);
    } catch (error) {
      const message = loadErrorMessage(error);
      if (hasDataRef.current) {
        // Se conservan los datos en pantalla; solo se avisa.
        Alert.alert('No se pudo actualizar la caja', message);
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

  const retry = () => {
    setLoading(true);
    setLoadError(null);
    loadContainer();
  };

  const handleEditItem = (item: Item) => {
    // El artículo de la lista es ligero (miniatura); EditItem trae la foto completa.
    navigation.navigate('EditItem', {item});
  };

  const handleDeleteItem = async (item: Item) => {
    Alert.alert(
      'Eliminar artículo',
      `¿Estás seguro de eliminar "${item.name}"?`,
      [
        {text: 'Cancelar', style: 'cancel'},
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteItem(item.id, item.containerId || containerId);
              loadContainer();
            } catch (error) {
              Alert.alert(
                'No se pudo eliminar el artículo',
                describeApiError(error).message,
              );
            }
          },
        },
      ],
    );
  };

  const navigateToChild = (child: ContainerChild) => {
    navigation.push('ContainerDetail', {containerId: child.id});
  };

  const renderItem = ({item}: {item: Item}) => {
    const imageUri = item.thumbnailUrl || item.imageUrl;
    return (
      <TouchableOpacity
        style={styles.itemCard}
        onPress={() => handleEditItem(item)}
        onLongPress={() => handleDeleteItem(item)}
        accessibilityRole="button"
        accessibilityLabel={item.name}
        accessibilityHint="Toca para editar, mantén presionado para eliminar">
        {imageUri ? (
          <Image source={{uri: imageUri}} style={styles.itemImage} />
        ) : (
          <View style={[styles.itemImage, styles.imagePlaceholder]}>
            <Text style={styles.imagePlaceholderText}>📷</Text>
          </View>
        )}
        <View style={styles.itemInfo}>
          <Text style={styles.itemName} numberOfLines={2}>
            {item.name}
          </Text>
          {!!item.category && (
            <Text style={styles.itemCategory}>{item.category}</Text>
          )}
          {item.isBorrowed && (
            <View style={styles.borrowedBadge}>
              <Text style={styles.borrowedBadgeText}>Prestado</Text>
            </View>
          )}
          {item.aiConfidence != null && item.aiConfidence > 0 && !item.isBorrowed && (
            <Text style={styles.confidence}>
              IA: {Math.round(item.aiConfidence * 100)}%
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderChildContainer = ({item}: {item: ContainerChild}) => (
    <TouchableOpacity
      style={styles.childCard}
      onPress={() => navigateToChild(item)}
      accessibilityRole="button"
      accessibilityLabel={`Abrir caja ${item.name}`}>
      <View style={styles.childIcon}>
        <Text style={styles.childIconText}>📦</Text>
      </View>
      <View style={styles.childInfo}>
        <Text style={styles.childName}>{item.name}</Text>
        {!!item.location && (
          <Text style={styles.childLocation}>{item.location}</Text>
        )}
      </View>
      <Text style={styles.childChevron}>{'>'}</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#e94560" />
      </View>
    );
  }

  if (!container) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.emptyText}>No se pudo abrir la caja</Text>
        <Text style={[styles.emptySubtext, styles.errorMessage]}>
          {loadError ?? 'Ocurrió un error inesperado.'}
        </Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={retry}
          accessibilityRole="button">
          <Text style={styles.addButtonText}>Reintentar</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => navigation.goBack()}
          accessibilityRole="button">
          <Text style={styles.secondaryButtonText}>Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const hasChildren = !!container.children && container.children.length > 0;
  const qrPending = isTempId(container.id);

  const listHeader = (
    <View>
      {fromCache && (
        <View style={styles.cachedBanner}>
          <Text style={styles.cachedBannerText}>
            Mostrando datos guardados en el teléfono
          </Text>
        </View>
      )}

      {/* Path Breadcrumb */}
      {!!container.path && (
        <View style={styles.pathContainer}>
          <Text style={styles.pathLabel}>Ruta:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Text style={styles.pathText}>{container.path}</Text>
          </ScrollView>
        </View>
      )}

      {/* Team Badge */}
      {!!container.teamName && (
        <View style={styles.teamBadgeContainer}>
          <View style={styles.teamBadge}>
            <Text style={styles.teamBadgeIcon}>👥</Text>
            <Text style={styles.teamBadgeText}>{container.teamName}</Text>
          </View>
        </View>
      )}

      {/* QR Code Display */}
      {showQR && (
        <View style={styles.qrContainer}>
          {qrPending ? (
            <Text style={styles.qrHint}>
              El código QR estará disponible cuando se sincronice
            </Text>
          ) : (
            <>
              <View style={styles.qrWrapper}>
                <QRCode
                  value={container.qrCode}
                  size={200}
                  backgroundColor="#fff"
                  color="#000"
                />
              </View>
              <Text style={styles.qrHint}>
                Escanea este código para ver el contenido de la caja
              </Text>
            </>
          )}
        </View>
      )}

      {/* Children Containers */}
      {hasChildren && (
        <View style={styles.childrenSection}>
          <Text style={styles.sectionTitle}>
            Cajas dentro ({container.children?.length})
          </Text>
          <FlatList
            data={container.children}
            renderItem={renderChildContainer}
            keyExtractor={item => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.childrenList}
          />
        </View>
      )}

      <Text style={[styles.sectionTitle, styles.itemsTitle]}>
        Artículos ({container.items?.length || 0})
      </Text>
    </View>
  );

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
        <View style={styles.headerInfo}>
          <Text style={styles.containerName}>{container.name}</Text>
          <Text style={styles.containerLocation}>
            Ubicación: {container.location}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => navigation.navigate('EditContainer', {container})}
          hitSlop={HIT_SLOP}
          accessibilityRole="button">
          <Text style={styles.editButtonText}>Editar</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.qrButton}
          onPress={() => setShowQR(!showQR)}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={showQR ? 'Ocultar código QR' : 'Mostrar código QR'}>
          <Text style={styles.qrButtonText}>QR</Text>
        </TouchableOpacity>
      </View>

      {/* Items List */}
      <FlatList
        data={container.items}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        numColumns={2}
        contentContainerStyle={styles.list}
        ListHeaderComponent={listHeader}
        removeClippedSubviews
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Sin artículos</Text>
            <Text style={styles.emptySubtext}>
              Presiona «Agregar artículos» para tomar fotos de lo que guardas
            </Text>
          </View>
        }
      />

      {/* Add Items Button */}
      <TouchableOpacity
        style={styles.addButton}
        onPress={() =>
          navigation.navigate('AddItems', {
            containerId: container.id,
            qrCode: container.qrCode,
          })
        }
        accessibilityRole="button">
        <Text style={styles.addButtonText}>+ Agregar artículos</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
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
  headerInfo: {
    flex: 1,
    marginLeft: 12,
  },
  containerName: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  containerLocation: {
    color: '#888',
    fontSize: 14,
    marginTop: 2,
  },
  editButton: {
    backgroundColor: '#e94560',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    marginRight: 8,
  },
  editButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 13,
  },
  qrButton: {
    backgroundColor: '#0f3460',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  qrButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  pathContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#0f3460',
  },
  pathLabel: {
    color: '#888',
    fontSize: 12,
    marginRight: 8,
  },
  pathText: {
    color: '#e94560',
    fontSize: 13,
    fontWeight: '500',
  },
  teamBadgeContainer: {
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  teamBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16213e',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  teamBadgeIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  teamBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  qrContainer: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#16213e',
  },
  qrWrapper: {
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  qrHint: {
    color: '#888',
    fontSize: 12,
    marginTop: 12,
  },
  childrenSection: {
    paddingTop: 16,
    paddingBottom: 8,
  },
  childrenList: {
    paddingHorizontal: 16,
  },
  childCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 12,
    marginRight: 12,
    minWidth: 180,
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  childIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#0f3460',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  childIconText: {
    fontSize: 20,
  },
  childInfo: {
    flex: 1,
  },
  childName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  childLocation: {
    color: '#888',
    fontSize: 11,
    marginTop: 2,
  },
  childChevron: {
    color: '#666',
    fontSize: 16,
    marginLeft: 8,
  },
  list: {
    padding: 10,
    paddingBottom: 100,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    marginLeft: 6,
  },
  itemCard: {
    flex: 1,
    margin: 6,
    backgroundColor: '#16213e',
    borderRadius: 12,
    overflow: 'hidden',
  },
  itemImage: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#0f3460',
  },
  imagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePlaceholderText: {
    fontSize: 32,
    opacity: 0.5,
  },
  cachedBanner: {
    backgroundColor: '#16213e',
    paddingVertical: 6,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  cachedBannerText: {
    color: '#aaa',
    fontSize: 12,
  },
  itemsTitle: {
    marginTop: 8,
  },
  errorMessage: {
    textAlign: 'center',
    paddingHorizontal: 30,
  },
  retryButton: {
    marginTop: 20,
    backgroundColor: '#e94560',
    paddingHorizontal: 30,
    paddingVertical: 14,
    borderRadius: 12,
  },
  secondaryButton: {
    marginTop: 12,
    paddingHorizontal: 30,
    paddingVertical: 14,
  },
  secondaryButtonText: {
    color: '#888',
    fontSize: 16,
  },
  itemInfo: {
    padding: 12,
  },
  itemName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  itemCategory: {
    color: '#e94560',
    fontSize: 12,
  },
  borrowedBadge: {
    backgroundColor: '#e94560',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginTop: 4,
  },
  borrowedBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  confidence: {
    color: '#888',
    fontSize: 10,
    marginTop: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptySubtext: {
    color: '#888',
    fontSize: 14,
    marginTop: 4,
  },
  addButton: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: '#e94560',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});
