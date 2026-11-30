import AsyncStorage from '@react-native-async-storage/async-storage';
import {networkStatus} from './networkStatus';
import {scopedKey, onStorageScopeChange, readJson} from './storageScope';
import {describeApiError, getErrorStatus, isAxiosLikeError} from './errors';
import {logger, errorInfo} from './logger';
import {randomSuffix} from './ids';

const QUEUE_NAME = 'sync_queue';
const FAILED_NAME = 'sync_failed';
const ID_MAP_NAME = 'temp_id_map';

// Espera entre reintentos: 5 s, 10 s, 20 s… con tope de 10 min. Sin límite de intentos.
const BASE_BACKOFF_MS = 5_000;
const MAX_BACKOFF_MS = 10 * 60_000;

export type SyncOperationType = 'CREATE' | 'UPDATE' | 'DELETE';
export type SyncEntityType = 'container' | 'item';

export interface SyncOperation {
  id: string;
  type: SyncOperationType;
  entity: SyncEntityType;
  entityId: string;
  data: any;
  timestamp: string;
  retries: number;
  /** ms epoch; antes de esto no se reintenta. */
  nextAttemptAt?: number;
  lastError?: string;
}

export interface FailedSyncOperation extends SyncOperation {
  failedAt: string;
  status?: number;
  errorMessage: string;
}

/** Lo que el ejecutor puede devolver: en CREATE, el id real asignado. */
export interface SyncExecutionResult {
  realId?: string;
}

export type SyncExecutor = (
  operation: SyncOperation,
) => Promise<SyncExecutionResult | void>;

export interface SyncProcessResult {
  success: number;
  /** Movidas a la lista de fallidas (4xx) en esta pasada. */
  failed: number;
  /** Quedan en cola para reintento (red, timeout, 5xx, 429). */
  retrying: number;
  /** Se detuvo por 401: la sesión expiró. */
  stoppedByAuth: boolean;
}

/** retry = red/timeout/5xx/429/408 · auth = 401 · fail = otro 4xx o error del cliente. */
export type SyncFailureClass = 'retry' | 'auth' | 'fail';

export function classifySyncError(error: unknown): SyncFailureClass {
  if (isAxiosLikeError(error)) {
    const status = getErrorStatus(error);
    if (status === undefined) {
      return 'retry';
    }
    if (status === 401) {
      return 'auth';
    }
    if (status >= 500 || status === 429 || status === 408) {
      return 'retry';
    }
    return 'fail';
  }
  return 'fail';
}

export function backoffDelay(retries: number): number {
  return Math.min(BASE_BACKOFF_MS * 2 ** Math.max(0, retries - 1), MAX_BACKOFF_MS);
}

type SyncStatusListener = (pendingCount: number, failedCount: number) => void;
type IdRemapListener = (tempId: string, realId: string) => void;

function requireKey(name: string): string {
  const key = scopedKey(name);
  if (!key) {
    throw new Error('No hay sesión activa para guardar cambios pendientes.');
  }
  return key;
}

class SyncQueue {
  private listeners: Set<SyncStatusListener> = new Set();
  private remapListeners: Set<IdRemapListener> = new Set();
  private isSyncing = false;
  // Mutex por promesa encadenada: serializa lectura-modificación-escritura.
  private lock: Promise<unknown> = Promise.resolve();

  constructor() {
    onStorageScopeChange(() => {
      this.notifyListeners();
    });
  }

  private withLock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.lock.then(fn, fn);
    this.lock = run.catch(() => undefined);
    return run;
  }

  // ---------- almacenamiento ----------
  private readList<T>(name: string): Promise<T[]> {
    return readJson<T[]>(name, []);
  }

  /** A diferencia de writeJson, falla si no hay sesión o no se pudo guardar. */
  private async writeList(name: string, value: unknown): Promise<void> {
    await AsyncStorage.setItem(requireKey(name), JSON.stringify(value));
  }

  async getQueue(): Promise<SyncOperation[]> {
    return this.readList<SyncOperation>(QUEUE_NAME);
  }

  async getFailedOperations(): Promise<FailedSyncOperation[]> {
    return this.readList<FailedSyncOperation>(FAILED_NAME);
  }

  getIdMap(): Promise<Record<string, string>> {
    return readJson<Record<string, string>>(ID_MAP_NAME, {});
  }

  /** Traduce un id temporal ya sincronizado a su id real (o lo deja igual). */
  async resolveId(id: string): Promise<string> {
    if (!id) {
      return id;
    }
    const map = await this.getIdMap();
    return map[id] ?? id;
  }

  // ---------- escritura ----------
  async addToQueue(
    type: SyncOperationType,
    entity: SyncEntityType,
    entityId: string,
    data: any,
  ): Promise<string> {
    const id = await this.withLock(async () => {
      const map = await this.getIdMap();
      const resolvedId = map[entityId] ?? entityId;
      const payload =
        data && typeof data === 'object' && data.parentId && map[data.parentId]
          ? {...data, parentId: map[data.parentId]}
          : data;
      const operation: SyncOperation = {
        id: randomSuffix(),
        type,
        entity,
        entityId: resolvedId,
        data: payload,
        timestamp: new Date().toISOString(),
        retries: 0,
      };

      const queue = await this.getQueue();
      const existingIndex = queue.findIndex(
        op => op.entity === entity && op.entityId === resolvedId,
      );

      if (existingIndex >= 0) {
        const existing = queue[existingIndex];
        if (type === 'DELETE') {
          if (existing.type === 'CREATE') {
            // Creado y borrado sin conexión: no se manda nada al servidor.
            queue.splice(existingIndex, 1);
            for (let i = queue.length - 1; i >= 0; i--) {
              if (queue[i].entity === entity && queue[i].entityId === resolvedId) {
                queue.splice(i, 1);
              }
            }
          } else {
            queue[existingIndex] = operation;
          }
        } else if (type === 'UPDATE') {
          if (existing.type === 'DELETE') {
            // Ya se va a borrar: ignorar la edición.
          } else {
            queue[existingIndex] = {
              ...existing,
              data: {...existing.data, ...payload},
              timestamp: existing.type === 'CREATE' ? existing.timestamp : operation.timestamp,
            };
          }
        } else {
          queue.push(operation);
        }
      } else {
        queue.push(operation);
      }

      await this.writeList(QUEUE_NAME, queue);
      return operation.id;
    });
    this.notifyListeners();
    return id;
  }

  /** Cancela todo lo pendiente de una entidad (p. ej. caja temporal borrada). */
  async cancelEntity(entity: SyncEntityType, entityId: string): Promise<number> {
    const removed = await this.withLock(async () => {
      const queue = await this.getQueue();
      const filtered = queue.filter(op => !(op.entity === entity && op.entityId === entityId));
      if (filtered.length !== queue.length) {
        await this.writeList(QUEUE_NAME, filtered);
      }
      return queue.length - filtered.length;
    });
    this.notifyListeners();
    return removed;
  }

  async removeFromQueue(operationId: string): Promise<void> {
    await this.withLock(async () => {
      const queue = await this.getQueue();
      await this.writeList(
        QUEUE_NAME,
        queue.filter(op => op.id !== operationId),
      );
    });
    this.notifyListeners();
  }

  private async markRetry(operationId: string, error: unknown): Promise<void> {
    await this.withLock(async () => {
      const queue = await this.getQueue();
      const index = queue.findIndex(op => op.id === operationId);
      if (index >= 0) {
        const retries = queue[index].retries + 1;
        queue[index] = {
          ...queue[index],
          retries,
          nextAttemptAt: Date.now() + backoffDelay(retries),
          lastError: describeApiError(error).kind,
        };
        await this.writeList(QUEUE_NAME, queue);
      }
    });
  }

  private async moveToFailed(operationId: string, error: unknown): Promise<void> {
    await this.withLock(async () => {
      const queue = await this.getQueue();
      const op = queue.find(o => o.id === operationId);
      if (!op) {
        return;
      }
      const info = describeApiError(error);
      const failed = await this.getFailedOperations();
      failed.push({
        ...op,
        failedAt: new Date().toISOString(),
        status: info.status,
        errorMessage: info.message,
      });
      await this.writeList(FAILED_NAME, failed);
      await this.writeList(
        QUEUE_NAME,
        queue.filter(o => o.id !== operationId),
      );
    });
  }

  /**
   * Guarda temporal→real y reescribe entityId/parentId de lo pendiente.
   * Avisa a los suscriptores (el store reemplaza el id en pantalla).
   */
  async remapTempId(tempId: string, realId: string): Promise<void> {
    await this.withLock(async () => {
      const map = await this.getIdMap();
      map[tempId] = realId;
      await this.writeList(ID_MAP_NAME, map);
      const queue = await this.getQueue();
      const rewritten = queue.map(op => {
        let next = op;
        if (op.entityId === tempId) {
          next = {...next, entityId: realId};
        }
        if (next.data && typeof next.data === 'object') {
          if (next.data.parentId === tempId) {
            next = {...next, data: {...next.data, parentId: realId}};
          }
          if (next.data.containerId === tempId) {
            next = {...next, data: {...next.data, containerId: realId}};
          }
        }
        return next;
      });
      await this.writeList(QUEUE_NAME, rewritten);
    });
    this.remapListeners.forEach(l => l(tempId, realId));
  }

  async getPendingCount(): Promise<number> {
    return (await this.getQueue()).length;
  }

  async getFailedCount(): Promise<number> {
    return (await this.getFailedOperations()).length;
  }

  async hasPending(): Promise<boolean> {
    return (await this.getPendingCount()) > 0;
  }

  // ---------- proceso ----------
  /**
   * Procesa en orden. Se detiene en el primer fallo reintentable (para no
   * desordenar operaciones dependientes) y ante 401 (sin consumir reintento).
   * Otros 4xx van a la lista de fallidas; nunca se borran en silencio.
   */
  async processQueue(
    executor: SyncExecutor,
    options: {ignoreBackoff?: boolean} = {},
  ): Promise<SyncProcessResult> {
    const result: SyncProcessResult = {
      success: 0,
      failed: 0,
      retrying: 0,
      stoppedByAuth: false,
    };
    if (this.isSyncing) {
      return result;
    }
    const isConnected = await networkStatus.checkConnection();
    if (!isConnected) {
      result.retrying = await this.getPendingCount();
      return result;
    }

    this.isSyncing = true;
    try {
      const snapshot = await this.getQueue();
      snapshot.sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      );

      for (const queued of snapshot) {
        // Releer: la operación pudo fusionarse, reescribirse o cancelarse.
        const current = (await this.getQueue()).find(op => op.id === queued.id);
        if (!current) {
          continue;
        }
        if (!options.ignoreBackoff && current.nextAttemptAt && current.nextAttemptAt > Date.now()) {
          break;
        }
        try {
          const outcome = await executor(current);
          await this.removeFromQueue(current.id);
          if (current.type === 'CREATE' && outcome && outcome.realId) {
            await this.remapTempId(current.entityId, outcome.realId);
          }
          result.success++;
        } catch (error) {
          const kind = classifySyncError(error);
          logger.warn('Sincronización falló', kind, errorInfo(error));
          if (kind === 'auth') {
            result.stoppedByAuth = true;
            break;
          }
          if (kind === 'retry') {
            await this.markRetry(current.id, error);
            break;
          }
          await this.moveToFailed(current.id, error);
          result.failed++;
        }
      }
      result.retrying = await this.getPendingCount();
    } finally {
      this.isSyncing = false;
      this.notifyListeners();
    }
    return result;
  }

  async clearQueue(): Promise<void> {
    const key = scopedKey(QUEUE_NAME);
    if (key) {
      await this.withLock(() => AsyncStorage.removeItem(key));
    }
    this.notifyListeners();
  }

  async clearFailed(): Promise<void> {
    const key = scopedKey(FAILED_NAME);
    if (key) {
      await this.withLock(() => AsyncStorage.removeItem(key));
    }
    this.notifyListeners();
  }

  // ---------- suscripciones ----------
  addListener(listener: SyncStatusListener): () => void {
    this.listeners.add(listener);
    Promise.all([this.getPendingCount(), this.getFailedCount()]).then(([p, f]) =>
      listener(p, f),
    );
    return () => {
      this.listeners.delete(listener);
    };
  }

  addRemapListener(listener: IdRemapListener): () => void {
    this.remapListeners.add(listener);
    return () => {
      this.remapListeners.delete(listener);
    };
  }

  async notifyListeners(): Promise<void> {
    const [pending, failed] = await Promise.all([
      this.getPendingCount(),
      this.getFailedCount(),
    ]);
    this.listeners.forEach(listener => listener(pending, failed));
  }
}

export const syncQueue = new SyncQueue();
