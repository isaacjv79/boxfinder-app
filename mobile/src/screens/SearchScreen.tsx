import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { CircleAlert, Clock, Search, SearchX, X } from 'lucide-react-native';
import { TabNavigation } from '../navigation/types';
import { Item } from '../types';
import { useStore } from '../store/useStore';
import { es } from '../i18n/es';
import { Theme, useTheme, useThemedStyles, TOUCH_MIN } from '../theme';
import {
  Button,
  EmptyState,
  Header,
  IconButton,
  Pressable,
  Screen,
  Text,
  toast,
} from '../ui';
import { SearchField } from './find/SearchField';
import { ResultRow, ResultRowSkeleton } from './find/ResultRow';
import { useRecentSearches } from './find/useRecentSearches';

const find = es.find;

const SEARCH_DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;
const SKELETON_ROWS = 5;
const t = find.search;

/**
 * Buscar. Regla de frecuencia: aquí se teclea mucho, así que nada se anima al
 * escribir ni al llegar resultados (sin `entering`, sin escalonado).
 */
export const SearchScreen: React.FC = () => {
  const navigation = useNavigation<TabNavigation<'SearchTab'>>();
  const styles = useThemedStyles(makeStyles);
  const searchResults = useStore(state => state.searchResults);
  const searchError = useStore(state => state.searchError);
  const searchFromCache = useStore(state => state.searchFromCache);
  const searchItems = useStore(state => state.searchItems);
  const clearSearch = useStore(state => state.clearSearch);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  // Sube para repetir la búsqueda actual (botón Reintentar) sin tocar el texto.
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef<TextInput>(null);
  const recents = useRecentSearches();
  const clearRecents = () => {
    const previous = recents.recent;
    recents.clear();
    toast.show({
      message: t.recentCleared,
      action: { label: es.common.undo, onPress: () => recents.restore(previous) },
    });
  };

  // Foco automático cada vez que se entra a la pestaña.
  useFocusEffect(
    useCallback(() => {
      const frame = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }, []),
  );

  // Debounce: busca 300 ms después de la última tecla (mínimo 2 caracteres).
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
  }, [query, attempt, searchItems, clearSearch]);

  const hasQuery = query.trim().length >= MIN_QUERY_LENGTH;

  // Último texto escrito, para que `remember` (y las filas memo) no cambien al teclear.
  const queryRef = useRef(query);
  queryRef.current = query;
  const addRecent = recents.add;

  const remember = useCallback(() => {
    const current = queryRef.current;
    if (current.trim().length >= MIN_QUERY_LENGTH) {
      addRecent(current);
    }
  }, [addRecent]);

  const openItem = useCallback(
    (item: Item) => {
      remember();
      navigation.navigate('EditItem', { item });
    },
    [remember, navigation],
  );
  const openBox = useCallback(
    (item: Item) => {
      remember();
      navigation.navigate('ContainerDetail', { containerId: item.containerId });
    },
    [remember, navigation],
  );

  const pickRecent = (q: string) => {
    setQuery(q);
    recents.add(q);
  };

  const renderItem = ({ item }: { item: Item }) => (
    <ResultRow item={item} onOpenItem={openItem} onOpenBox={openBox} />
  );

  const renderEmpty = () => {
    if (!hasQuery) {
      return (
        <InitialState
          tooShort={query.trim().length > 0}
          recent={recents.recent}
          onUse={pickRecent}
          onRemove={recents.remove}
          onClearAll={clearRecents}
        />
      );
    }
    if (loading) {
      return (
        <View>
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <ResultRowSkeleton key={i} />
          ))}
        </View>
      );
    }
    if (searchError) {
      return (
        <EmptyState
          icon={CircleAlert}
          title={t.errorTitle}
          message={searchError}
          action={{ label: t.retry, onPress: () => setAttempt(a => a + 1) }}
        />
      );
    }
    return (
      <EmptyState
        icon={SearchX}
        title={t.emptyTitle}
        message={t.emptyText(query.trim())}
      />
    );
  };

  const showResults = hasQuery && searchResults.length > 0;

  return (
    <Screen padded={false}>
      <View style={styles.top}>
        <Header title={t.title} />
        <SearchField
          ref={inputRef}
          value={query}
          onChangeText={setQuery}
          onClear={() => {
            setQuery('');
            inputRef.current?.focus();
          }}
          onSubmitEditing={remember}
        />
      </View>
      <FlatList
        data={showResults ? searchResults : []}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          showResults ? (
            <View style={styles.count}>
              <Text
                variant="mono"
                color="inkMuted"
                accessibilityLiveRegion="polite"
              >
                {t.count(searchResults.length)}
              </Text>
              {searchFromCache ? (
                <Text variant="caption" color="inkMuted">
                  {t.fromCache}
                </Text>
              ) : null}
            </View>
          ) : null
        }
        ListEmptyComponent={renderEmpty()}
      />
    </Screen>
  );
};

function InitialState({
  tooShort,
  recent,
  onUse,
  onRemove,
  onClearAll,
}: {
  tooShort: boolean;
  recent: string[];
  onUse: (q: string) => void;
  onRemove: (q: string) => void;
  onClearAll: () => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View>
      {tooShort ? (
        <Text variant="caption" color="inkMuted" style={styles.count}>
          {t.minChars}
        </Text>
      ) : null}
      {recent.length > 0 ? (
        <View style={styles.recent}>
          <View style={styles.recentHead}>
            <Text variant="label" color="inkMuted">
              {t.recentTitle}
            </Text>
            <Button
              label={t.recentClearAll}
              variant="ghost"
              size="sm"
              onPress={onClearAll}
            />
          </View>
          {recent.map(q => (
            <View key={q} style={styles.recentRow}>
              <Pressable
                style={styles.recentMain}
                onPress={() => onUse(q)}
                accessibilityLabel={t.recentUse(q)}
              >
                <Clock size={18} color={theme.colors.inkMuted} strokeWidth={1.75} />
                <Text numberOfLines={1} style={styles.recentText}>
                  {q}
                </Text>
              </Pressable>
              <IconButton
                icon={X}
                accessibilityLabel={t.recentRemove(q)}
                onPress={() => onRemove(q)}
                color="inkMuted"
                iconSize={18}
              />
            </View>
          ))}
        </View>
      ) : tooShort ? null : (
        <EmptyState icon={Search} title={t.introTitle} message={t.introText} />
      )}
    </View>
  );
}

const makeStyles = (th: Theme) =>
  StyleSheet.create({
    top: { paddingHorizontal: th.space.screen, paddingBottom: th.space.sm },
    list: {
      paddingHorizontal: th.space.screen,
      paddingBottom: th.space.xxxl,
      flexGrow: 1,
    },
    count: { paddingTop: th.space.sm, paddingBottom: th.space.xs },
    recent: { paddingTop: th.space.sm },
    recentHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    recentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: th.colors.line,
    },
    recentMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: th.space.md,
      minHeight: TOUCH_MIN,
    },
    recentText: { flex: 1 },
  });
