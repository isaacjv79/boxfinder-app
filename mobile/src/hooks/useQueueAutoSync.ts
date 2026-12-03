import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';
import { useNetworkStatus } from './useNetworkStatus';

/**
 * Sincroniza la cola offline sola: (a) al volver la red con pendientes y (b)
 * cuando el contador pasa de 0 a >0 estando en línea (incluye abrir la app con
 * red: el contador llega tras montar). Nunca en cada cambio del contador (bucle
 * mientras la cola espera). Se monta UNA vez, en la parte autenticada de
 * `RootNavigator`; ninguna pantalla debe repetirlo.
 */
export function useQueueAutoSync(): void {
  const pendingSyncCount = useStore(s => s.pendingSyncCount);
  const syncPendingOperations = useStore(s => s.syncPendingOperations);
  const { isOffline } = useNetworkStatus();

  const prevPending = useRef(0);
  const wasOffline = useRef(isOffline);
  useEffect(() => {
    const cameBack = wasOffline.current && !isOffline;
    const newPending = prevPending.current === 0 && pendingSyncCount > 0;
    wasOffline.current = isOffline;
    prevPending.current = pendingSyncCount;
    if (!isOffline && pendingSyncCount > 0 && (cameBack || newPending)) {
      syncPendingOperations().catch(() => {
        // El estado de la cola lo muestra StatusPill.
      });
    }
  }, [isOffline, pendingSyncCount, syncPendingOperations]);
}
