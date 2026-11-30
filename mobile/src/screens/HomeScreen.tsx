import React, {useState, useCallback, useEffect, useMemo} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  ScrollView,
} from 'react-native';
import {
  useNavigation,
  useFocusEffect,
  useRoute,
  RouteProp,
} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList, Container} from '../types';
import {useStore} from '../store/useStore';
import {useNetworkStatus} from '../hooks/useNetworkStatus';
import {syncQueue} from '../services/syncQueue';
import {describeApiError} from '../services/errors';
import {RefreshErrorBanner} from '../components/RefreshErrorBanner';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
// El escáner manda aquí la etiqueta (UUID) de una caja que aún no existe.
type HomeRouteProp = RouteProp<
  {Home: {pendingQrCode?: string} | undefined},
  'Home'
>;

const ENTITY_LABELS: Record<string, string> = {
  container: 'Caja',
  item: 'Artículo',
};
const OPERATION_LABELS: Record<string, string> = {
  CREATE: 'crear',
  UPDATE: 'editar',
  DELETE: 'eliminar',
};

const COLORS = [
  '#e94560',
  '#0f3460',
  '#16213e',
  '#533483',
  '#2c698d',
  '#e8630a',
];

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<HomeRouteProp>();
  const containers = useStore(s => s.containers);
  const containersError = useStore(s => s.containersError);
  const isOfflineData = useStore(s => s.isOfflineData);
  const failedSyncCount = useStore(s => s.failedSyncCount);
  const clearFailedSync = useStore(s => s.clearFailedSync);
  const loadContainers = useStore(s => s.loadContainers);
  const addContainer = useStore(s => s.addContainer);
  const deleteContainer = useStore(s => s.deleteContainer);
  const pendingSyncCount = useStore(s => s.pendingSyncCount);
  const updatePendingSyncCount = useStore(s => s.updatePendingSyncCount);
  const syncPendingOperations = useStore(s => s.syncPendingOperations);
  const {isOffline} = useNetworkStatus();
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [showParentPicker, setShowParentPicker] = useState(false);
  const [newContainer, setNewContainer] = useState({
    name: '',
    row: '1',
    column: 'A',
    description: '',
    color: COLORS[0],
    parentId: undefined as string | undefined,
  });
  // Etiqueta escaneada que se vinculará a la caja nueva.
  const [pendingQrCode, setPendingQrCode] = useState<string | undefined>();

  const containersWithChildren = useMemo(() => {
    const ids = new Set<string>();
    containers.forEach(c => {
      if (c.parentId) {
        ids.add(c.parentId);
      }
    });
    return ids;
  }, [containers]);

  // Llega desde el escáner: abrir el alta con la etiqueta vinculada.
  const routeQrCode = route.params?.pendingQrCode;
  useEffect(() => {
    if (routeQrCode) {
      setPendingQrCode(routeQrCode);
      setModalVisible(true);
      (navigation as unknown as {setParams: (p: object) => void}).setParams({
        pendingQrCode: undefined,
      });
    }
  }, [routeQrCode, navigation]);

  const closeModal = () => {
    setModalVisible(false);
    setShowParentPicker(false);
    setPendingQrCode(undefined);
  };

  // Update pending sync count on focus
  useFocusEffect(
    useCallback(() => {
      loadContainers();
      updatePendingSyncCount();
    }, [loadContainers, updatePendingSyncCount]),
  );

  // Auto-sync when coming back online
  useEffect(() => {
    if (!isOffline && pendingSyncCount > 0) {
      syncPendingOperations();
    }
  }, [isOffline, pendingSyncCount, syncPendingOperations]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadContainers();
    setRefreshing(false);
  };

  const handleAddContainer = async () => {
    if (!newContainer.name.trim()) {
      Alert.alert('Error', 'Por favor ingresa un nombre para la caja');
      return;
    }
    const row = parseInt(newContainer.row, 10);
    if (!Number.isFinite(row) || row < 1) {
      Alert.alert('Error', 'La fila debe ser un número mayor a 0');
      return;
    }

    try {
      await addContainer(
        newContainer.name,
        row,
        newContainer.column,
        newContainer.description || undefined,
        newContainer.color,
        newContainer.parentId,
        undefined,
        pendingQrCode,
      );
      closeModal();
      setNewContainer({
        name: '',
        row: '1',
        column: 'A',
        description: '',
        color: COLORS[0],
        parentId: undefined,
      });
    } catch (error) {
      const info = describeApiError(error);
      if (info.kind === 'conflict' && pendingQrCode) {
        Alert.alert(
          'Etiqueta en uso',
          'Esta etiqueta ya está vinculada a otra caja. Escanéala de nuevo para abrir esa caja, o crea la caja sin etiqueta.',
          [
            {text: 'Cancelar', style: 'cancel'},
            {
              text: 'Crear sin etiqueta',
              onPress: () => setPendingQrCode(undefined),
            },
          ],
        );
        return;
      }
      Alert.alert('Error', info.message || 'No se pudo crear la caja');
    }
  };

  const handleDeleteContainer = (container: Container) => {
    Alert.alert(
      'Eliminar caja',
      `¿Estás seguro de eliminar "${container.name}"? Se eliminarán todos los artículos que contiene.`,
      [
        {text: 'Cancelar', style: 'cancel'},
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteContainer(container.id);
            } catch (error) {
              Alert.alert(
                'No se pudo eliminar la caja',
                describeApiError(error).message,
              );
            }
          },
        },
      ],
    );
  };

  const showFailedSync = async () => {
    let lines = '';
    try {
      const failed = await syncQueue.getFailedOperations();
      lines = failed
        .slice(0, 10)
        .map(op => {
          const entity = ENTITY_LABELS[op.entity] ?? op.entity;
          const action = OPERATION_LABELS[op.type] ?? op.type;
          const name =
            op.data && typeof op.data.name === 'string' ? ` «${op.data.name}»` : '';
          return `• ${entity}${name}: ${action}`;
        })
        .join('\n');
      if (failed.length > 10) {
        lines += `\n… y ${failed.length - 10} más`;
      }
    } catch {
      lines = 'No se pudo leer el detalle.';
    }
    Alert.alert(
      'Cambios que no se pudieron sincronizar',
      `${lines}\n\nEl servidor los rechazó. Puedes descartarlos; no se volverán a intentar.`,
      [
        {text: 'Cerrar', style: 'cancel'},
        {
          text: 'Descartar',
          style: 'destructive',
          onPress: async () => {
            await clearFailedSync();
            await updatePendingSyncCount();
          },
        },
      ],
    );
  };

  const getParentName = (parentId: string | undefined) => {
    if (!parentId) return null;
    const parent = containers.find(c => c.id === parentId);
    return parent?.name || null;
  };

  const renderContainer = ({item}: {item: Container}) => {
    const hasChildren = containersWithChildren.has(item.id);

    return (
      <TouchableOpacity
        style={[styles.containerCard, {borderLeftColor: item.color || COLORS[0]}]}
        onPress={() => navigation.navigate('ContainerDetail', {containerId: item.id})}
        onLongPress={() => handleDeleteContainer(item)}>
        <View style={styles.containerHeader}>
          <View style={styles.locationBadge}>
            <Text style={styles.locationText}>{item.location}</Text>
          </View>
          <View style={styles.badges}>
            {hasChildren && (
              <View style={styles.childBadge}>
                <Text style={styles.childBadgeText}>📦</Text>
              </View>
            )}
            {!!item.teamName && (
              <View style={styles.teamBadge}>
                <Text style={styles.teamBadgeText}>👥</Text>
              </View>
            )}
          </View>
        </View>
        <Text style={styles.containerName}>{item.name}</Text>
        {!!item.parentName && (
          <Text style={styles.parentInfo}>
            en {item.parentName}
          </Text>
        )}
        {!!item.description && !item.parentName && (
          <Text style={styles.containerDescription} numberOfLines={1}>
            {item.description}
          </Text>
        )}
        <Text style={styles.itemCount}>
          {item.itemCount} {item.itemCount === 1 ? 'artículo' : 'artículos'}
        </Text>
      </TouchableOpacity>
    );
  };

  const selectedParentName = getParentName(newContainer.parentId);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mis cajas</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Agregar caja">
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Offline Banner */}
      {isOffline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>
            Sin conexión: los cambios se sincronizarán al volver
          </Text>
          {pendingSyncCount > 0 && (
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>{pendingSyncCount}</Text>
            </View>
          )}
        </View>
      )}

      {/* Pending Sync Banner (when online but has pending) */}
      {!isOffline && pendingSyncCount > 0 && (
        <TouchableOpacity
          style={styles.syncingBanner}
          onPress={syncPendingOperations}
          accessibilityRole="button">
          <Text style={styles.syncingBannerText}>
            Sincronizando {pendingSyncCount} cambios...
          </Text>
        </TouchableOpacity>
      )}

      {/* Datos de la caché */}
      {!isOffline && isOfflineData && !containersError && (
        <View style={styles.cachedBanner}>
          <Text style={styles.cachedBannerText}>
            Mostrando datos guardados en el teléfono
          </Text>
        </View>
      )}

      {/* Error al refrescar con datos en pantalla */}
      <RefreshErrorBanner error={containersError} hasData={containers.length > 0} onRetry={onRefresh} />

      {/* Cambios rechazados por el servidor */}
      {failedSyncCount > 0 && (
        <TouchableOpacity
          style={styles.failedBanner}
          onPress={showFailedSync}
          accessibilityRole="button">
          <Text style={styles.failedBannerText}>
            {failedSyncCount === 1
              ? '1 cambio no se pudo sincronizar · Ver detalle'
              : `${failedSyncCount} cambios no se pudieron sincronizar · Ver detalle`}
          </Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={containers}
        renderItem={renderContainer}
        keyExtractor={item => item.id}
        numColumns={2}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#e94560"
          />
        }
        ListEmptyComponent={
          containersError ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No se pudo cargar tus cajas</Text>
              <Text style={styles.emptySubtext}>{containersError}</Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={onRefresh}
                accessibilityRole="button">
                <Text style={styles.retryButtonText}>Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No tienes cajas</Text>
              <Text style={styles.emptySubtext}>
                Presiona + para agregar tu primera caja
              </Text>
            </View>
          )
        }
      />

      {/* Add Container Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={closeModal}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Nueva caja</Text>

              {!!pendingQrCode && (
                <View style={styles.qrNotice}>
                  <Text style={styles.qrNoticeText}>
                    Se vinculará a la etiqueta escaneada
                  </Text>
                </View>
              )}

              <TextInput
                style={styles.input}
                placeholder="Nombre (ej: Ropa de Invierno)"
                placeholderTextColor="#666"
                value={newContainer.name}
                onChangeText={text =>
                  setNewContainer(prev => ({...prev, name: text}))
                }
              />

              {/* Parent Container Selector */}
              <Text style={styles.inputLabel}>Dentro de otra caja (opcional)</Text>
              <TouchableOpacity
                style={styles.parentSelector}
                onPress={() => setShowParentPicker(!showParentPicker)}>
                <Text style={selectedParentName ? styles.parentSelectedText : styles.parentPlaceholder}>
                  {selectedParentName || 'Ninguno (nivel superior)'}
                </Text>
                <Text style={styles.parentChevron}>
                  {showParentPicker ? '▲' : '▼'}
                </Text>
              </TouchableOpacity>

              {showParentPicker && (
                <View style={styles.parentPickerList}>
                  <TouchableOpacity
                    style={[
                      styles.parentOption,
                      !newContainer.parentId && styles.parentOptionSelected,
                    ]}
                    onPress={() => {
                      setNewContainer(prev => ({...prev, parentId: undefined}));
                      setShowParentPicker(false);
                    }}>
                    <Text style={styles.parentOptionText}>Ninguno (nivel superior)</Text>
                  </TouchableOpacity>
                  {containers.map(parent => (
                    <TouchableOpacity
                      key={parent.id}
                      style={[
                        styles.parentOption,
                        newContainer.parentId === parent.id && styles.parentOptionSelected,
                      ]}
                      onPress={() => {
                        setNewContainer(prev => ({...prev, parentId: parent.id}));
                        setShowParentPicker(false);
                      }}>
                      <Text style={styles.parentOptionIcon}>📦</Text>
                      <Text style={styles.parentOptionText}>{parent.name}</Text>
                      <Text style={styles.parentOptionLocation}>{parent.location}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <View style={styles.row}>
                <View style={styles.halfInput}>
                  <Text style={styles.inputLabel}>Columna</Text>
                  <View style={styles.pickerRow}>
                    {COLUMNS.slice(0, 4).map(col => (
                      <TouchableOpacity
                        key={col}
                        style={[
                          styles.pickerItem,
                          newContainer.column === col && styles.pickerItemSelected,
                        ]}
                        onPress={() =>
                          setNewContainer(prev => ({...prev, column: col}))
                        }>
                        <Text
                          style={[
                            styles.pickerText,
                            newContainer.column === col &&
                              styles.pickerTextSelected,
                          ]}>
                          {col}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.halfInput}>
                  <Text style={styles.inputLabel}>Fila</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="1"
                    placeholderTextColor="#666"
                    value={newContainer.row}
                    onChangeText={text =>
                      setNewContainer(prev => ({...prev, row: text}))
                    }
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Descripción (opcional)"
                placeholderTextColor="#666"
                value={newContainer.description}
                onChangeText={text =>
                  setNewContainer(prev => ({...prev, description: text}))
                }
                multiline
              />

              <Text style={styles.inputLabel}>Color</Text>
              <View style={styles.colorPicker}>
                {COLORS.map(color => (
                  <TouchableOpacity
                    key={color}
                    style={[
                      styles.colorOption,
                      {backgroundColor: color},
                      newContainer.color === color && styles.colorSelected,
                    ]}
                    onPress={() =>
                      setNewContainer(prev => ({...prev, color}))
                    }
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={`Color ${color}`}
                    accessibilityState={{selected: newContainer.color === color}}
                  />
                ))}
              </View>

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={closeModal}>
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveButton}
                  onPress={handleAddContainer}>
                  <Text style={styles.saveButtonText}>Crear</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
  },
  offlineBanner: {
    backgroundColor: '#e8630a',
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  offlineBannerText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  pendingBadge: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 10,
  },
  pendingBadgeText: {
    color: '#e8630a',
    fontSize: 12,
    fontWeight: 'bold',
  },
  syncingBanner: {
    backgroundColor: '#2c698d',
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  syncingBannerText: {
    color: '#fff',
    fontSize: 13,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e94560',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: {
    fontSize: 28,
    color: '#fff',
    lineHeight: 30,
  },
  list: {
    padding: 10,
  },
  containerCard: {
    flex: 1,
    margin: 6,
    padding: 16,
    backgroundColor: '#16213e',
    borderRadius: 12,
    borderLeftWidth: 4,
  },
  containerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationBadge: {
    backgroundColor: '#0f3460',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  locationText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  badges: {
    flexDirection: 'row',
    gap: 4,
  },
  childBadge: {
    backgroundColor: '#0f3460',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  childBadgeText: {
    fontSize: 10,
  },
  teamBadge: {
    backgroundColor: '#533483',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  teamBadgeText: {
    fontSize: 10,
  },
  containerName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  parentInfo: {
    color: '#e94560',
    fontSize: 11,
    marginBottom: 4,
  },
  containerDescription: {
    color: '#888',
    fontSize: 12,
    marginBottom: 4,
  },
  itemCount: {
    color: '#888',
    fontSize: 12,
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
  failedBanner: {
    backgroundColor: '#533483',
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  failedBannerText: {
    color: '#fff',
    fontSize: 13,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#e94560',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  qrNotice: {
    backgroundColor: '#0f3460',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  qrNoticeText: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
  },
  emptyText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  emptySubtext: {
    color: '#888',
    fontSize: 14,
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#16213e',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
    maxHeight: '85%',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 20,
    textAlign: 'center',
  },
  input: {
    backgroundColor: '#0f3460',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#fff',
    marginBottom: 16,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  inputLabel: {
    color: '#888',
    fontSize: 14,
    marginBottom: 8,
  },
  parentSelector: {
    backgroundColor: '#0f3460',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  parentPlaceholder: {
    color: '#666',
    fontSize: 16,
  },
  parentSelectedText: {
    color: '#fff',
    fontSize: 16,
  },
  parentChevron: {
    color: '#888',
    fontSize: 12,
  },
  parentPickerList: {
    backgroundColor: '#0f3460',
    borderRadius: 12,
    marginBottom: 16,
    maxHeight: 200,
  },
  parentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#16213e',
  },
  parentOptionSelected: {
    backgroundColor: '#16213e',
  },
  parentOptionIcon: {
    fontSize: 16,
    marginRight: 10,
  },
  parentOptionText: {
    color: '#fff',
    fontSize: 14,
    flex: 1,
  },
  parentOptionLocation: {
    color: '#888',
    fontSize: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  pickerItem: {
    flex: 1,
    padding: 12,
    backgroundColor: '#0f3460',
    borderRadius: 8,
    alignItems: 'center',
  },
  pickerItemSelected: {
    backgroundColor: '#e94560',
  },
  pickerText: {
    color: '#888',
    fontWeight: '600',
  },
  pickerTextSelected: {
    color: '#fff',
  },
  colorPicker: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  colorOption: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  colorSelected: {
    borderWidth: 3,
    borderColor: '#fff',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#0f3460',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#888',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#e94560',
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
