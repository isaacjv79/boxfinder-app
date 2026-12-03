import React, {useState, useRef} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {useRoute, useNavigation, RouteProp} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {
  launchCamera,
  launchImageLibrary,
  ImagePickerResponse,
} from 'react-native-image-picker';
import {RootStackParamList, Item} from '../types';
import {api} from '../services/api';
import {describeApiError} from '../services/errors';
import {HIT_SLOP} from '../components/hitSlop';

type RouteProps = RouteProp<RootStackParamList, 'AddItems'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface AddedItem {
  /** Id local de la fila (no depende de la uri ni del índice). */
  localId: string;
  imageUri: string;
  item?: Item;
  loading: boolean;
  error?: string;
}

function pickerErrorMessage(result: ImagePickerResponse): string | null {
  if (!result.errorCode) {
    return null;
  }
  switch (result.errorCode) {
    case 'camera_unavailable':
      return 'La cámara no está disponible en este dispositivo.';
    case 'permission':
      return 'BoxFinder no tiene permiso para usar la cámara o la fototeca. Actívalo en Ajustes.';
    default:
      return result.errorMessage || 'No se pudo obtener la foto.';
  }
}

export const AddItemsScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();
  const [addedItems, setAddedItems] = useState<AddedItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const nextId = useRef(0);

  const showPickerError = (result: ImagePickerResponse) => {
    const message = pickerErrorMessage(result);
    if (message) {
      Alert.alert('Foto', message);
    }
  };

  const handleTakePhoto = async () => {
    const result = await launchCamera({
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 1024,
      maxHeight: 1024,
      includeBase64: true,
    });
    showPickerError(result);

    if (result.assets?.[0]?.base64 && result.assets[0].uri) {
      await processImage(result.assets[0].uri, result.assets[0].base64);
    }
  };

  const handleSelectFromGallery = async () => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 1024,
      maxHeight: 1024,
      includeBase64: true,
      selectionLimit: 5,
    });
    showPickerError(result);

    if (result.assets) {
      for (const asset of result.assets) {
        if (asset.base64 && asset.uri) {
          await processImage(asset.uri, asset.base64);
        }
      }
    }
  };

  const updateRow = (localId: string, patch: Partial<AddedItem>) => {
    setAddedItems(prev =>
      prev.map(i => (i.localId === localId ? {...i, ...patch} : i)),
    );
  };

  const processImage = async (uri: string, base64: string) => {
    nextId.current += 1;
    const localId = `row-${nextId.current}`;
    setAddedItems(prev => [...prev, {localId, imageUri: uri, loading: true}]);
    setProcessing(true);

    try {
      const item = await api.addItem({
        containerId: route.params.containerId,
        imageBase64: base64,
      });
      updateRow(localId, {item, loading: false});
    } catch (err: unknown) {
      updateRow(localId, {loading: false, error: describeApiError(err).message});
    } finally {
      setProcessing(false);
    }
  };

  const handleRemoveItem = async (row: AddedItem) => {
    if (row.loading) {
      return;
    }
    if (row.item) {
      try {
        await api.deleteItem(row.item.id, row.item.containerId || route.params.containerId);
      } catch (error) {
        Alert.alert(
          'No se pudo quitar el artículo',
          describeApiError(error).message,
        );
        return;
      }
    }
    setAddedItems(prev => prev.filter(i => i.localId !== row.localId));
  };

  const handleDone = () => {
    const successCount = addedItems.filter(i => i.item).length;
    if (successCount > 0) {
      Alert.alert(
        'Artículos agregados',
        successCount === 1
          ? 'Se agregó 1 artículo.'
          : `Se agregaron ${successCount} artículos.`,
        [{text: 'OK', onPress: () => navigation.goBack()}],
      );
    } else {
      navigation.goBack();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Volver">
          <Text style={styles.backButtonText}>{'<'}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Agregar artículos</Text>
        <TouchableOpacity
          style={styles.doneButton}
          onPress={handleDone}
          hitSlop={HIT_SLOP}
          accessibilityRole="button">
          <Text style={styles.doneButtonText}>Listo</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cameraButtons}>
        <TouchableOpacity
          style={styles.cameraButton}
          onPress={handleTakePhoto}
          disabled={processing}
          accessibilityRole="button">
          <Text style={styles.cameraIcon}>📷</Text>
          <Text style={styles.cameraButtonText}>Tomar foto</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.cameraButton, styles.galleryButton]}
          onPress={handleSelectFromGallery}
          disabled={processing}
          accessibilityRole="button">
          <Text style={styles.cameraIcon}>🖼️</Text>
          <Text style={styles.cameraButtonText}>Galería</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.hint}>
        La IA identificará automáticamente cada artículo
      </Text>

      <ScrollView style={styles.itemsList}>
        {addedItems.map(item => (
          <View key={item.localId} style={styles.addedItem}>
            <Image source={{uri: item.imageUri}} style={styles.itemImage} />
            <View style={styles.itemInfo}>
              {item.loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color="#e94560" />
                  <Text style={styles.loadingText}>Analizando con IA...</Text>
                </View>
              ) : item.error ? (
                <Text style={styles.errorText}>{item.error}</Text>
              ) : item.item ? (
                <>
                  <Text style={styles.itemName}>{item.item.name}</Text>
                  {!!item.item.category && (
                    <Text style={styles.itemCategory}>{item.item.category}</Text>
                  )}
                  {item.item.aiConfidence != null && item.item.aiConfidence > 0 && (
                    <Text style={styles.confidence}>
                      Confianza: {Math.round(item.item.aiConfidence * 100)}%
                    </Text>
                  )}
                </>
              ) : null}
            </View>
            <TouchableOpacity
              style={[styles.removeButton, item.loading && styles.removeButtonDisabled]}
              onPress={() => handleRemoveItem(item)}
              disabled={item.loading}
              hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Quitar artículo"
              accessibilityState={{disabled: item.loading}}>
              <Text style={styles.removeButtonText}>x</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>

      {addedItems.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>📦</Text>
          <Text style={styles.emptyText}>
            Toma fotos de los artículos que quieres guardar
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  doneButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  doneButtonText: {
    color: '#e94560',
    fontSize: 16,
    fontWeight: '600',
  },
  cameraButtons: {
    flexDirection: 'row',
    padding: 20,
    gap: 16,
  },
  cameraButton: {
    flex: 1,
    backgroundColor: '#e94560',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  galleryButton: {
    backgroundColor: '#0f3460',
  },
  cameraIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  cameraButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  hint: {
    color: '#888',
    textAlign: 'center',
    marginBottom: 20,
  },
  itemsList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  addedItem: {
    flexDirection: 'row',
    backgroundColor: '#16213e',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  itemImage: {
    width: 80,
    height: 80,
    backgroundColor: '#0f3460',
  },
  itemInfo: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadingText: {
    color: '#888',
    marginLeft: 8,
    fontSize: 12,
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
    marginBottom: 2,
  },
  confidence: {
    color: '#888',
    fontSize: 10,
  },
  errorText: {
    color: '#e94560',
    fontSize: 12,
  },
  removeButton: {
    width: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeButtonDisabled: {
    opacity: 0.3,
  },
  removeButtonText: {
    color: '#888',
    fontSize: 18,
    fontWeight: 'bold',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 100,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    color: '#888',
    fontSize: 16,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
});
