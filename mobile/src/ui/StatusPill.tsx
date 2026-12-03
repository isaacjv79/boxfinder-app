import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { ChevronRight } from 'lucide-react-native';
import { useTheme, motion, ColorToken } from '../theme';
import { t } from '../i18n/es';
import { useStore } from '../store/useStore';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { syncQueue, FailedSyncOperation } from '../services/syncQueue';
import { Pressable } from './Pressable';
import { Text } from './Text';
import { Sheet } from './Sheet';
import { Button } from './Button';
import { HoldToConfirm } from './HoldToConfirm';
import { toast } from './Toast';
import { exitMs } from './motion';

export type SyncStatusKind = 'failed' | 'offline' | 'pending' | 'cached' | 'ok';

/**
 * Estado de conexión en una sola pieza. Prioridad del contrato:
 * fallidas > sin conexión > pendientes > datos guardados.
 */
export function useSyncStatus() {
  const failed = useStore(s => s.failedSyncCount);
  const pending = useStore(s => s.pendingSyncCount);
  // Lista de cajas servida desde la caché del teléfono. La búsqueda indica su
  // propio origen en caché con una línea local (SearchScreen), no la píldora.
  const cached = useStore(s => s.isOfflineData);
  const { isOffline } = useNetworkStatus();

  let kind: SyncStatusKind = 'ok';
  if (failed > 0) {
    kind = 'failed';
  } else if (isOffline) {
    kind = 'offline';
  } else if (pending > 0) {
    kind = 'pending';
  } else if (cached) {
    kind = 'cached';
  }
  return { kind, failed, pending, isOffline };
}

const dotColor: Record<Exclude<SyncStatusKind, 'ok'>, ColorToken> = {
  failed: 'danger',
  offline: 'warning',
  pending: 'accent',
  cached: 'kraft',
};

/** Píldora bajo la cabecera; tocarla abre la hoja con detalle y acciones. No ocupa espacio si todo está bien. */
export function StatusPill({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const { kind, failed, pending } = useSyncStatus();
  const [open, setOpen] = useState(false);

  const label =
    kind === 'failed'
      ? t.status.failed(failed)
      : kind === 'offline'
      ? pending > 0
        ? t.status.offlinePending(pending)
        : t.status.offline
      : kind === 'pending'
      ? t.status.pending(pending)
      : t.status.cached;

  // La hoja se monta siempre en la misma posición: si el estado pasa a «ok»
  // con la hoja abierta, se cierra con su animación en vez de desaparecer.
  return (
    <>
      {kind !== 'ok' ? (
        <Animated.View
          entering={FadeIn.duration(motion.base)}
          exiting={FadeOut.duration(exitMs(motion.base))}
          style={style}
        >
          <Pressable
            onPress={() => setOpen(true)}
            accessibilityLabel={label}
            accessibilityHint={t.status.a11yHint}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[
              styles.pill,
              {
                backgroundColor:
                  kind === 'failed'
                    ? theme.colors.accentSoft
                    : theme.colors.surface,
                borderColor:
                  kind === 'failed' ? theme.colors.danger : theme.colors.line,
              },
            ]}
          >
            <View
              style={[
                styles.dot,
                {
                  backgroundColor:
                    theme.colors[
                      dotColor[kind as Exclude<SyncStatusKind, 'ok'>]
                    ],
                },
              ]}
            />
            <Text variant="label" numberOfLines={1} style={styles.label}>
              {label}
            </Text>
            <ChevronRight
              size={16}
              color={theme.colors.inkMuted}
              strokeWidth={1.75}
            />
          </Pressable>
        </Animated.View>
      ) : null}
      <StatusSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function StatusSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { kind, pending, isOffline } = useSyncStatus();
  const syncPendingOperations = useStore(s => s.syncPendingOperations);
  const clearFailedSync = useStore(s => s.clearFailedSync);
  const updatePendingSyncCount = useStore(s => s.updatePendingSyncCount);
  const loadContainers = useStore(s => s.loadContainers);
  const [failedOps, setFailedOps] = useState<FailedSyncOperation[] | null>(
    null,
  );
  const [loadError, setLoadError] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!open || kind !== 'failed') {
      return;
    }
    syncQueue
      .getFailedOperations()
      .then(ops => {
        setFailedOps(ops);
        setLoadError(false);
      })
      .catch(() => setLoadError(true));
  }, [open, kind]);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    try {
      const result = await syncPendingOperations();
      toast.show(
        result.success > 0
          ? { message: t.status.syncDone(result.success), tone: 'success' }
          : { message: t.status.syncNothing },
      );
      onClose();
    } catch {
      toast.show({ message: t.status.syncError, tone: 'error' });
    } finally {
      setSyncing(false);
    }
  }, [syncPendingOperations, onClose]);

  // Datos guardados: volver a pedirlos al servidor.
  const retry = useCallback(async () => {
    setSyncing(true);
    try {
      await loadContainers();
      if (useStore.getState().isOfflineData) {
        toast.show({ message: t.status.retryFailed, tone: 'warning' });
      } else {
        toast.show({ message: t.status.retryDone, tone: 'success' });
        onClose();
      }
    } finally {
      setSyncing(false);
    }
  }, [loadContainers, onClose]);

  const discard = useCallback(async () => {
    await clearFailedSync();
    await updatePendingSyncCount();
    toast.show({ message: t.status.discarded });
    onClose();
  }, [clearFailedSync, updatePendingSyncCount, onClose]);

  const detail =
    kind === 'failed'
      ? t.status.failedDetail
      : kind === 'offline'
      ? t.status.offlineDetail
      : kind === 'pending'
      ? t.status.pendingDetail
      : t.status.cachedDetail;

  return (
    <Sheet visible={open} onClose={onClose} title={t.status.sheetTitle}>
      <View style={styles.sheetBody}>
        <Text color="inkMuted">{detail}</Text>
        {kind === 'failed' ? (
          <View style={styles.list}>
            {loadError ? (
              <Text variant="label" color="inkMuted">
                {t.status.failedListError}
              </Text>
            ) : (
              (failedOps ?? [])
                .slice(0, 8)
                .map(op => <FailedRow key={op.id} op={op} />)
            )}
            {failedOps && failedOps.length > 8 ? (
              <Text variant="caption" color="inkMuted">
                {t.status.more(failedOps.length - 8)}
              </Text>
            ) : null}
          </View>
        ) : null}
        <View style={styles.actions}>
          {!isOffline && pending > 0 ? (
            <Button
              label={t.status.syncNow}
              onPress={syncNow}
              loading={syncing}
              fullWidth
            />
          ) : null}
          {kind === 'cached' ? (
            <Button
              label={t.common.retry}
              onPress={retry}
              loading={syncing}
              variant="secondary"
              fullWidth
            />
          ) : null}
          {kind === 'failed' ? (
            <HoldToConfirm label={t.status.discardFailed} onConfirm={discard} />
          ) : null}
        </View>
      </View>
    </Sheet>
  );
}

function FailedRow({ op }: { op: FailedSyncOperation }) {
  const theme = useTheme();
  const entity = t.status.entity[op.entity] ?? op.entity;
  const action = t.status.operation[op.type] ?? op.type;
  const name =
    op.data && typeof op.data.name === 'string' ? op.data.name : null;
  return (
    <View style={[styles.row, { borderColor: theme.colors.line }]}>
      <Text variant="mono" color="inkMuted">
        {action.toUpperCase()}
      </Text>
      <Text variant="label" numberOfLines={1} style={styles.rowText}>
        {name ? `${entity} · ${name}` : entity}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 32,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '100%',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { flexShrink: 1 },
  sheetBody: { gap: 16, paddingBottom: 8 },
  list: { gap: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  rowText: { flex: 1 },
  actions: { gap: 12 },
});
