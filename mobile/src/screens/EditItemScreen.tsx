import React, { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import {
  Box,
  HandHelping,
  ImageOff,
  Plus,
  WifiOff,
  X,
} from 'lucide-react-native';
import { RootNavigation, RootStackParamList } from '../navigation/types';
import type { UpdateItemDto } from '../types';
import { api, isFromCache } from '../services/api';
import { Theme, motion, useTheme, useThemedStyles, TOUCH_MIN } from '../theme';
import { es } from '../i18n/es';
import {
  Button,
  Chip,
  Field,
  Header,
  HoldToConfirm,
  IconButton,
  Screen,
  Skeleton,
  Text,
  haptics,
  toast,
  useSyncStatus,
  formatLocation,
  Notice,
  errorText,
} from '../ui';
import {
  BottomBar,
  confidencePct,
  useBottomBarSpace,
} from './detail/shared';
import { itemThumb } from './items';

const detail = es.detail;

type RouteProps = RouteProp<RootStackParamList, 'EditItem'>;

const CATEGORIES = Object.keys(detail.item.categories);

const normalize = (value: string | null | undefined) => (value ?? '').trim();

/** Proporción de la foto, acotada para que una panorámica o un retrato extremo no rompan la pantalla. */
const clampRatio = (r: number) => Math.min(Math.max(r, 0.75), 2);

type Errors = { name?: string; borrowedTo?: string; loan?: string };

export const EditItemScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<RootNavigation>();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const bottomSpace = useBottomBarSpace();
  const { isOffline } = useSyncStatus();
  const { item } = route.params;

  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description || '');
  const [category, setCategory] = useState(item.category || 'otro');
  const [tags, setTags] = useState<string[]>(item.aiTags || []);
  const [newTag, setNewTag] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  // Préstamo
  const [isBorrowed, setIsBorrowed] = useState(item.isBorrowed || false);
  const [borrowedTo, setBorrowedTo] = useState(item.borrowedTo || '');
  const [borrowedNote, setBorrowedNote] = useState(item.borrowedNote || '');

  // La lista trae la miniatura; la foto completa solo con GET /items/:id.
  const [imageUri, setImageUri] = useState(itemThumb(item));
  const [loadingImage, setLoadingImage] = useState(false);
  const [ratio, setRatio] = useState(4 / 3);

  useEffect(() => {
    const needsFull =
      item.hasFullImage || !(item.imageUrl || item.thumbnailUrl);
    if (!needsFull) {
      return;
    }
    let cancelled = false;
    setLoadingImage(true);
    api
      .getItem(item.id)
      .then(full => {
        if (!cancelled && full.imageUrl) {
          setImageUri(full.imageUrl);
        }
      })
      .catch(() => {
        // Sin conexión: se queda la miniatura.
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingImage(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [item.id, item.hasFullImage, item.imageUrl, item.thumbnailUrl]);

  // Estado del préstamo ya guardado en el servidor. Se actualiza tras guardarlo
  // para que un reintento (si `updateItem` falló) no vuelva a prestar.
  const savedLoan = useRef({
    isBorrowed: !!item.isBorrowed,
    borrowedTo: item.borrowedTo,
    borrowedNote: item.borrowedNote,
  });
  const loanSaved = useRef(false);

  /** Qué hay que hacer con el préstamo ('' y null cuentan igual). */
  const loanAction = (): 'borrow' | 'return' | null => {
    const base = savedLoan.current;
    const wasBorrowed = base.isBorrowed;
    if (isBorrowed) {
      const changed =
        !wasBorrowed ||
        normalize(borrowedTo) !== normalize(base.borrowedTo) ||
        normalize(borrowedNote) !== normalize(base.borrowedNote);
      return changed ? 'borrow' : null;
    }
    return wasBorrowed ? 'return' : null;
  };

  const handleSave = async () => {
    const found: Errors = {};
    if (!name.trim()) {
      found.name = detail.item.errors.nameRequired;
    }
    if (isBorrowed && !borrowedTo.trim()) {
      found.borrowedTo = detail.item.errors.borrowedToRequired;
    }
    const loan = loanAction();
    // Bug 2: el préstamo solo se guarda con red. Se avisa y NO se guarda nada,
    // para no dejar el artículo a medias.
    if (loan && isOffline) {
      found.loan = detail.item.loanBlocked;
    }
    setErrors(found);
    if (found.name || found.borrowedTo || found.loan) {
      haptics.warning();
      if (found.loan) {
        toast.show({ message: detail.item.loanBlocked, tone: 'warning' });
      }
      return;
    }

    setSaving(true);
    try {
      // Primero el préstamo (exige red): si falla, no se ha tocado nada más.
      if (loan === 'borrow') {
        await api.borrowItem(item.id, {
          isBorrowed: true,
          borrowedTo: normalize(borrowedTo),
          // '' borra la nota; undefined la dejaría igual en el servidor.
          borrowedNote: normalize(borrowedNote),
        });
        savedLoan.current = {
          isBorrowed: true,
          borrowedTo: normalize(borrowedTo),
          borrowedNote: normalize(borrowedNote),
        };
        loanSaved.current = true;
      } else if (loan === 'return') {
        await api.returnItem(item.id);
        savedLoan.current = {
          isBorrowed: false,
          borrowedTo: null,
          borrowedNote: null,
        };
        loanSaved.current = true;
      }

      const updateData: UpdateItemDto = {
        name: name.trim(),
        // Bug 1: '' vacía la descripción (undefined la dejaba igual).
        description: description.trim(),
        category,
        aiTags: tags,
      };
      const updated = await api.updateItem(item.id, updateData);

      haptics.success();
      toast.show(
        isFromCache(updated)
          ? { message: detail.item.savedOffline, tone: 'neutral' }
          : { message: detail.item.saved, tone: 'success' },
      );
      navigation.goBack();
    } catch (error) {
      haptics.warning();
      toast.show({
        message: loanSaved.current
          ? errorText(detail.item.loanSavedRestFailed, error)
          : errorText(detail.item.saveFailed, error),
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteItem(item.id, item.containerId);
      toast.show({ message: detail.item.deleted, tone: 'success' });
      navigation.goBack();
    } catch (error) {
      toast.show({
        message: errorText(detail.item.deleteFailed, error),
        tone: 'error',
      });
      setDeleting(false);
    }
  };

  const addTag = () => {
    const tag = newTag.trim().toLowerCase();
    if (tag && !tags.includes(tag)) {
      setTags([...tags, tag]);
    }
    setNewTag('');
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tg => tg !== tagToRemove));
  };

  const categories = CATEGORIES.includes(category)
    ? CATEGORIES
    : [...CATEGORIES, category];
  const pct = confidencePct(item);
  const borrowedSince = item.borrowedAt
    ? new Date(item.borrowedAt).toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  return (
    <Screen keyboard padded={false}>
      <View style={styles.headerPad}>
        <Header title={detail.item.title} back size="compact" />
      </View>

      <ScrollView
        style={styles.fill}
        contentContainerStyle={{ paddingBottom: bottomSpace }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {/* Foto a ancho completo con su proporción real */}
        <View style={[styles.photo, { width, aspectRatio: ratio }]}>
          {imageUri ? (
            <Animated.Image
              key={imageUri}
              entering={FadeIn.duration(motion.base).easing(motion.easeOut)}
              source={{ uri: imageUri }}
              style={styles.fill}
              resizeMode="contain"
              accessibilityLabel={detail.item.photoA11y(item.name)}
              accessibilityIgnoresInvertColors
              onLoad={e => {
                const { width: w, height: h } = e.nativeEvent.source;
                if (w > 0 && h > 0) {
                  setRatio(clampRatio(w / h));
                }
              }}
            />
          ) : loadingImage ? (
            <Skeleton height={width / ratio} radius={0} />
          ) : (
            <View
              style={styles.noPhoto}
              accessible
              accessibilityLabel={detail.item.noPhoto}
            >
              <ImageOff
                size={32}
                color={theme.colors.inkFaint}
                strokeWidth={1.75}
              />
              <Text variant="caption" color="inkMuted">
                {detail.item.noPhoto}
              </Text>
            </View>
          )}
          {pct != null ? (
            <View style={styles.badge}>
              <Text variant="mono">{detail.item.confidence(pct)}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.form}>
          <Field
            label={detail.item.name}
            placeholder={detail.item.namePlaceholder}
            value={name}
            onChangeText={text => {
              setName(text);
              if (errors.name) {
                setErrors(e => ({ ...e, name: undefined }));
              }
            }}
            error={errors.name}
            returnKeyType="next"
          />
          <Field
            label={detail.item.description}
            placeholder={detail.item.descriptionPlaceholder}
            value={description}
            onChangeText={setDescription}
            multiline
          />

          <View style={styles.group}>
            <Text variant="label">{detail.item.category}</Text>
            <View style={styles.chips}>
              {categories.map(cat => (
                <Chip
                  key={cat}
                  label={detail.item.categories[cat] ?? cat}
                  selected={category === cat}
                  onPress={() => setCategory(cat)}
                />
              ))}
            </View>
          </View>

          <View style={styles.group}>
            <Text variant="label">{detail.item.tags}</Text>
            <Text variant="caption" color="inkMuted">
              {detail.item.tagsHint}
            </Text>
            {tags.length > 0 ? (
              <View style={styles.chips}>
                {tags.map(tag => (
                  <Chip
                    key={tag}
                    label={tag}
                    icon={X}
                    onPress={() => removeTag(tag)}
                    accessibilityLabel={detail.item.removeTag(tag)}
                  />
                ))}
              </View>
            ) : (
              <Text variant="caption" color="inkMuted">
                {detail.item.noTags}
              </Text>
            )}
            <View style={styles.addTag}>
              <Field
                label={detail.item.newTag}
                placeholder={detail.item.newTagPlaceholder}
                value={newTag}
                onChangeText={setNewTag}
                onSubmitEditing={addTag}
                returnKeyType="done"
                autoCapitalize="none"
                style={styles.fill}
              />
              <IconButton
                icon={Plus}
                accessibilityLabel={detail.item.addTag}
                onPress={addTag}
                variant="tonal"
                disabled={!newTag.trim()}
                style={styles.addTagButton}
              />
            </View>
          </View>

          {/* Préstamo: sección propia */}
          <View style={styles.loan}>
            <View style={styles.loanHead}>
              <HandHelping
                size={22}
                color={theme.colors.ink}
                strokeWidth={1.75}
              />
              <View style={styles.fill}>
                <Text variant="heading">{detail.item.loan}</Text>
                <Text variant="caption" color="inkMuted">
                  {detail.item.loanHint}
                </Text>
              </View>
              <Switch
                value={isBorrowed}
                onValueChange={value => {
                  haptics.selection();
                  setIsBorrowed(value);
                  setErrors(e => ({
                    ...e,
                    loan: undefined,
                    borrowedTo: undefined,
                  }));
                }}
                accessibilityLabel={detail.item.loanSwitch}
                trackColor={{
                  false: theme.colors.line,
                  true: theme.colors.accent,
                }}
                thumbColor={theme.colors.surface}
                ios_backgroundColor={theme.colors.line}
              />
            </View>

            {isOffline ? (
              <Notice icon={WifiOff} title={detail.item.loanOffline} />
            ) : null}
            {errors.loan ? (
              <Text
                variant="caption"
                color="danger"
                accessibilityLiveRegion="polite"
              >
                {errors.loan}
              </Text>
            ) : null}

            {isBorrowed ? (
              <View style={styles.loanFields}>
                <Field
                  label={detail.item.borrowedTo}
                  placeholder={detail.item.borrowedToPlaceholder}
                  value={borrowedTo}
                  onChangeText={text => {
                    setBorrowedTo(text);
                    if (errors.borrowedTo) {
                      setErrors(e => ({ ...e, borrowedTo: undefined }));
                    }
                  }}
                  error={errors.borrowedTo}
                  autoCapitalize="words"
                />
                <Field
                  label={detail.item.borrowedNote}
                  placeholder={detail.item.borrowedNotePlaceholder}
                  value={borrowedNote}
                  onChangeText={setBorrowedNote}
                  multiline
                />
                {borrowedSince && item.isBorrowed ? (
                  <Text variant="mono" color="inkMuted">
                    {detail.item.borrowedSince(borrowedSince)}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.location} accessible>
            <Box size={20} color={theme.colors.inkMuted} strokeWidth={1.75} />
            <Text variant="label" color="inkMuted">
              {detail.item.location}
            </Text>
            <Text variant="label" style={styles.fill} numberOfLines={1}>
              {item.containerName}
            </Text>
            {item.containerLocation ? (
              <Text variant="mono" color="inkMuted">
                {formatLocation(item.containerLocation)}
              </Text>
            ) : null}
          </View>

          <HoldToConfirm
            label={detail.item.holdToDelete}
            onConfirm={handleDelete}
            disabled={deleting || saving}
          />
        </View>
      </ScrollView>

      <BottomBar>
        <Button
          label={detail.item.save}
          loading={saving}
          loadingLabel={detail.item.saving}
          disabled={deleting}
          onPress={handleSave}
          fullWidth
        />
      </BottomBar>
    </Screen>
  );
};

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    headerPad: { paddingHorizontal: t.space.screen },
    photo: {
      backgroundColor: t.colors.surfaceSunken,
      overflow: 'hidden',
    },
    noPhoto: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.sm,
    },
    badge: {
      position: 'absolute',
      left: t.space.screen,
      bottom: t.space.md,
      paddingHorizontal: t.space.sm,
      paddingVertical: t.space.xs,
      borderRadius: t.radius.chip,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.line,
    },
    form: {
      paddingHorizontal: t.space.screen,
      paddingTop: t.space.xl,
      gap: t.space.xl,
    },
    group: { gap: t.space.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    addTag: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space.sm },
    addTagButton: { width: 52, height: 52 },
    loan: {
      gap: t.space.md,
      padding: t.space.lg,
      borderRadius: t.radius.card,
      borderWidth: 1,
      borderColor: t.colors.line,
      backgroundColor: t.colors.surface,
    },
    loanHead: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    loanFields: { gap: t.space.lg },
    location: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      minHeight: TOUCH_MIN,
    },
  });
