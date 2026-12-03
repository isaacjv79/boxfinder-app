import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeOut,
  useReducedMotion,
} from 'react-native-reanimated';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import {
  launchCamera,
  launchImageLibrary,
  ImagePickerResponse,
} from 'react-native-image-picker';
import {
  Camera,
  CloudUpload,
  Images,
  ScanSearch,
  WifiOff,
} from 'lucide-react-native';
import { RootNavigation, RootStackParamList } from '../navigation/types';
import type { Item } from '../types';
import { api } from '../services/api';
import { describeApiError } from '../services/errors';
import { isTempId } from '../services/ids';
import { Theme, motion, useThemedStyles } from '../theme';
import { es } from '../i18n/es';
import {
  Button,
  EmptyState,
  Header,
  Notice,
  Screen,
  Text,
  exitMs,
  haptics,
  layoutTransition,
  toast,
  useSyncStatus,
  errorText,
} from '../ui';
import { CaptureButton } from './detail/CaptureButton';
import { CaptureRow, CaptureRowData, photoArrival } from './detail/CaptureRow';

const detail = es.detail;

type RouteProps = RouteProp<RootStackParamList, 'AddItems'>;

/** Subidas simultáneas: la IA tarda; dos a la vez no satura la red del teléfono. */
const MAX_PARALLEL = 2;
/** La subida de una foto de 1024 px es corta; pasado esto, lo que se espera es la IA. */
const IDENTIFYING_AFTER_MS = 1200;

function pickerErrorMessage(result: ImagePickerResponse): string | null {
  if (!result.errorCode) {
    return null;
  }
  switch (result.errorCode) {
    case 'camera_unavailable':
      return detail.add.errors.cameraUnavailable;
    case 'permission':
      return detail.add.errors.permission;
    default:
      return result.errorMessage || detail.add.errors.generic;
  }
}

export const AddItemsScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<RootNavigation>();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const { isOffline } = useSyncStatus();
  const containerId = route.params.containerId;
  const tempBox = isTempId(containerId);
  const canCapture = !isOffline && !tempBox;

  const [rows, setRows] = useState<CaptureRowData[]>([]);
  const nextId = useRef(0);
  // La foto en base64 se guarda fuera del estado (pesa) y solo hasta que se sube.
  const photos = useRef(new Map<string, string>());
  const queue = useRef<string[]>([]);
  const active = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const updateRow = useCallback(
    (localId: string, patch: Partial<CaptureRowData>) => {
      setRows(prev =>
        prev.map(r => (r.localId === localId ? { ...r, ...patch } : r)),
      );
    },
    [],
  );

  const upload = useCallback(
    async (localId: string) => {
      const base64 = photos.current.get(localId);
      if (!base64) {
        return;
      }
      updateRow(localId, { status: 'uploading', error: undefined });
      const timer = setTimeout(() => {
        setRows(prev =>
          prev.map(r =>
            r.localId === localId && r.status === 'uploading'
              ? { ...r, status: 'identifying' }
              : r,
          ),
        );
      }, IDENTIFYING_AFTER_MS);
      try {
        // api.addItem lleva su propio timeout de subida (60 s).
        const item = await api.addItem({ containerId, imageBase64: base64 });
        photos.current.delete(localId);
        updateRow(localId, { status: 'done', item });
        if (mounted.current) {
          haptics.success();
        }
      } catch (err: unknown) {
        updateRow(localId, {
          status: 'error',
          error: describeApiError(err).message,
        });
      } finally {
        clearTimeout(timer);
      }
    },
    [containerId, updateRow],
  );

  const pump = useCallback(() => {
    while (active.current < MAX_PARALLEL && queue.current.length > 0) {
      const localId = queue.current.shift() as string;
      active.current += 1;
      upload(localId).finally(() => {
        active.current -= 1;
        pump();
      });
    }
  }, [upload]);

  const enqueue = (uri: string, base64: string) => {
    nextId.current += 1;
    const localId = `row-${nextId.current}`;
    photos.current.set(localId, base64);
    // La más nueva arriba, junto a los botones de captura.
    setRows(prev => [{ localId, imageUri: uri, status: 'queued' }, ...prev]);
    queue.current.push(localId);
  };

  const showPickerError = (result: ImagePickerResponse) => {
    const message = pickerErrorMessage(result);
    if (message) {
      toast.show({ message, tone: 'warning' });
    }
  };

  const takePhoto = async () => {
    const result = await launchCamera({
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 1024,
      maxHeight: 1024,
      includeBase64: true,
    });
    showPickerError(result);
    const asset = result.assets?.[0];
    if (asset?.base64 && asset.uri) {
      enqueue(asset.uri, asset.base64);
      pump();
    }
  };

  const pickFromGallery = async () => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 1024,
      maxHeight: 1024,
      includeBase64: true,
      selectionLimit: 5,
    });
    showPickerError(result);
    for (const asset of result.assets ?? []) {
      if (asset.base64 && asset.uri) {
        enqueue(asset.uri, asset.base64);
      }
    }
    pump();
  };

  const retry = (localId: string) => {
    if (!photos.current.has(localId)) {
      return;
    }
    updateRow(localId, { status: 'queued', error: undefined });
    queue.current.push(localId);
    pump();
  };

  const remove = async (row: CaptureRowData) => {
    if (row.status === 'done' && row.item) {
      updateRow(row.localId, { status: 'removing' });
      try {
        await api.deleteItem(row.item.id, row.item.containerId || containerId);
      } catch (error) {
        updateRow(row.localId, { status: 'done' });
        toast.show({
          message: errorText(detail.add.removeFailed, error),
          tone: 'error',
        });
        return;
      }
    }
    queue.current = queue.current.filter(id => id !== row.localId);
    photos.current.delete(row.localId);
    setRows(prev => prev.filter(r => r.localId !== row.localId));
  };

  const openItem = (item: Item) => navigation.navigate('EditItem', { item });

  const done = rows.filter(r => r.status === 'done').length;
  const busy = rows.filter(
    r =>
      r.status === 'queued' ||
      r.status === 'uploading' ||
      r.status === 'identifying',
  ).length;

  const finish = () => {
    if (done > 0) {
      toast.show({ message: detail.add.added(done), tone: 'success' });
    }
    navigation.goBack();
  };

  const summary = detail.add.summary(done, busy);
  const rowLayout = layoutTransition(reduced);
  const rowExit = FadeOut.duration(exitMs(motion.base));

  return (
    <Screen scroll edges={['top', 'bottom']} contentStyle={styles.content}>
      <Header
        title={detail.add.title}
        back
        size="compact"
        right={
          <Button
            label={detail.add.done}
            variant="ghost"
            size="sm"
            onPress={finish}
          />
        }
      />

      {isOffline ? (
        <Notice
          icon={WifiOff}
          title={detail.add.offlineTitle}
          message={detail.add.offlineMessage}
        />
      ) : tempBox ? (
        <Notice
          icon={CloudUpload}
          title={detail.add.tempTitle}
          message={detail.add.tempMessage}
        />
      ) : null}

      <View style={styles.capture}>
        <CaptureButton
          icon={Camera}
          label={detail.add.camera}
          hint={detail.add.cameraHint}
          onPress={takePhoto}
          primary
          disabled={!canCapture}
        />
        <CaptureButton
          icon={Images}
          label={detail.add.gallery}
          hint={detail.add.galleryHint}
          onPress={pickFromGallery}
          disabled={!canCapture}
        />
      </View>

      <Text
        variant={summary ? 'mono' : 'caption'}
        color="inkMuted"
        accessibilityLiveRegion="polite"
      >
        {summary || detail.add.intro}
      </Text>

      {rows.length === 0 ? (
        <EmptyState
          icon={ScanSearch}
          title={detail.add.emptyTitle}
          message={detail.add.emptyMessage}
        />
      ) : (
        <View>
          {rows.map(row => (
            <Animated.View
              key={row.localId}
              entering={photoArrival(reduced)}
              exiting={rowExit}
              layout={rowLayout}
            >
              <CaptureRow
                row={row}
                onRetry={retry}
                onRemove={remove}
                onOpen={openItem}
              />
            </Animated.View>
          ))}
        </View>
      )}
    </Screen>
  );
};

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { gap: t.space.lg, paddingBottom: t.space.xxxl },
    capture: { flexDirection: 'row', gap: t.space.md },
  });
