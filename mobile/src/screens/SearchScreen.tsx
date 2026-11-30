import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList, Item} from '../types';
import {useStore} from '../store/useStore';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const SEARCH_DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;

export const SearchScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const searchResults = useStore(state => state.searchResults);
  const searchError = useStore(state => state.searchError);
  const searchFromCache = useStore(state => state.searchFromCache);
  const searchItems = useStore(state => state.searchItems);
  const clearSearch = useStore(state => state.clearSearch);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // Debounce: busca 300 ms después de la última tecla.
  useEffect(() => {
    const text = query.trim();
    if (text.length < MIN_QUERY_LENGTH) {
      clearSearch();
      setLoading(false);
      return;
    }
    setLoading(true);
    let active = true;
    const timer = setTimeout(async () => {
      await searchItems(text);
      if (active) {
        setLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, searchItems, clearSearch]);

  const openContainer = (item: Item) =>
    navigation.navigate('ContainerDetail', {containerId: item.containerId});
  const editItem = (item: Item) => navigation.navigate('EditItem', {item});

  const renderItem = ({item}: {item: Item}) => {
    const imageUri = item.thumbnailUrl || item.imageUrl;
    return (
      <TouchableOpacity
        style={styles.resultCard}
        onPress={() => openContainer(item)}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, en ${item.containerName} ${item.containerLocation}`}
        accessibilityHint="Abre la caja donde está guardado">
        {imageUri ? (
          <Image source={{uri: imageUri}} style={styles.resultImage} />
        ) : (
          <View style={[styles.resultImage, styles.imagePlaceholder]}>
            <Text style={styles.placeholderIcon}>📷</Text>
          </View>
        )}
        <View style={styles.resultInfo}>
          <Text style={styles.resultName} numberOfLines={2}>
            {item.name}
          </Text>
          {!!item.description && (
            <Text style={styles.resultDescription} numberOfLines={2}>
              {item.description}
            </Text>
          )}
          <View style={styles.resultLocation}>
            <View style={styles.locationBadge}>
              <Text style={styles.locationText}>{item.containerLocation}</Text>
            </View>
            <Text style={styles.containerName} numberOfLines={1}>
              {item.containerName}
            </Text>
          </View>
          {item.aiTags?.length > 0 && (
            <View style={styles.tags}>
              {item.aiTags.slice(0, 3).map(tag => (
                <View key={tag} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => editItem(item)}
          accessibilityRole="button"
          accessibilityLabel={`Editar ${item.name}`}>
          <Text style={styles.editButtonText}>Editar</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const hasQuery = query.trim().length >= MIN_QUERY_LENGTH;

  const renderEmpty = () => {
    if (!hasQuery) {
      return (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Busca tus artículos</Text>
          <Text style={styles.emptySubtext}>
            Escribe al menos 2 caracteres para buscar
          </Text>
        </View>
      );
    }
    if (loading) {
      return (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color="#e94560" />
          <Text style={styles.loadingText}>Buscando...</Text>
        </View>
      );
    }
    if (searchError) {
      return (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No se pudo buscar</Text>
          <Text style={styles.emptySubtext}>{searchError}</Text>
        </View>
      );
    }
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No se encontraron resultados</Text>
        <Text style={styles.emptySubtext}>Intenta con otras palabras clave</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Buscar</Text>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar artículos..."
          placeholderTextColor="#666"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Buscar artículos"
        />
        {loading && hasQuery && (
          <ActivityIndicator
            style={styles.inlineSpinner}
            size="small"
            color="#e94560"
          />
        )}
        {query.length > 0 && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => setQuery('')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Borrar búsqueda">
            <Text style={styles.clearButtonText}>x</Text>
          </TouchableOpacity>
        )}
      </View>

      {hasQuery && searchFromCache && searchResults.length > 0 && (
        <Text style={styles.cacheNote}>
          Sin conexión: resultados guardados en el teléfono
        </Text>
      )}

      <FlatList
        data={hasQuery ? searchResults : []}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={renderEmpty()}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  header: {
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#fff',
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  clearButton: {
    position: 'absolute',
    right: 16,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0f3460',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearButtonText: {
    color: '#888',
    fontSize: 14,
    fontWeight: 'bold',
  },
  inlineSpinner: {
    position: 'absolute',
    right: 52,
  },
  cacheNote: {
    color: '#aaa',
    fontSize: 12,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  imagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderIcon: {
    fontSize: 28,
    opacity: 0.5,
  },
  editButton: {
    alignSelf: 'center',
    marginRight: 10,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#0f3460',
  },
  editButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  loadingText: {
    color: '#888',
    marginTop: 12,
  },
  list: {
    padding: 20,
    paddingTop: 0,
  },
  resultCard: {
    flexDirection: 'row',
    backgroundColor: '#16213e',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  resultImage: {
    width: 100,
    height: 100,
    backgroundColor: '#0f3460',
  },
  resultInfo: {
    flex: 1,
    padding: 12,
  },
  resultName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  resultDescription: {
    color: '#888',
    fontSize: 12,
    marginBottom: 8,
  },
  resultLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationBadge: {
    backgroundColor: '#e94560',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 8,
  },
  locationText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  containerName: {
    color: '#888',
    fontSize: 12,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    backgroundColor: '#0f3460',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagText: {
    color: '#888',
    fontSize: 10,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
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
    textAlign: 'center',
  },
});
