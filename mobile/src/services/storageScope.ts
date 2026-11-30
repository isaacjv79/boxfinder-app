import AsyncStorage from '@react-native-async-storage/async-storage';
import {API_HOST} from './config';
import {logger, errorInfo} from './logger';

// Todas las llaves de caché/cola llevan servidor + usuario, para que un cambio
// de cuenta o de servidor nunca muestre datos ajenos.
const ROOT = '@bf';
const LEGACY_PREFIX = '@boxfinder_';

let currentUserId: string | null = null;
const scopeListeners = new Set<(userId: string | null) => void>();

export function setStorageUser(userId: string | null): void {
  if (currentUserId === userId) {
    return;
  }
  currentUserId = userId;
  scopeListeners.forEach(l => l(userId));
}

export function onStorageScopeChange(
  listener: (userId: string | null) => void,
): () => void {
  scopeListeners.add(listener);
  return () => {
    scopeListeners.delete(listener);
  };
}

/** Prefijo de llaves del usuario actual, o null si no hay sesión. */
export function scopePrefix(): string | null {
  if (!currentUserId) {
    return null;
  }
  return `${ROOT}:${API_HOST}:${currentUserId}:`;
}

/** Llave con alcance del usuario actual, o null si no hay sesión. */
export function scopedKey(name: string): string | null {
  const prefix = scopePrefix();
  return prefix ? prefix + name : null;
}

/** Lee JSON de la llave con alcance; sin sesión o JSON corrupto → fallback. */
export async function readJson<T>(name: string, fallback: T): Promise<T> {
  const key = scopedKey(name);
  if (!key) {
    return fallback;
  }
  try {
    const data = await AsyncStorage.getItem(key);
    return data ? (JSON.parse(data) as T) : fallback;
  } catch (error) {
    logger.error(`Error leyendo caché ${name}`, errorInfo(error));
    return fallback;
  }
}

/** Escribe JSON; sin sesión no hace nada y los errores solo se registran. */
export async function writeJson(name: string, value: unknown): Promise<void> {
  const key = scopedKey(name);
  if (!key) {
    return;
  }
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    logger.error(`Error guardando caché ${name}`, errorInfo(error));
  }
}

export async function removeKey(name: string): Promise<void> {
  const key = scopedKey(name);
  if (!key) {
    return;
  }
  try {
    await AsyncStorage.removeItem(key);
  } catch (error) {
    logger.error(`Error borrando caché ${name}`, errorInfo(error));
  }
}

/**
 * Borra las llaves antiguas sin alcance (`@boxfinder_*`): pertenecían al
 * servidor anterior y no se sabe de qué usuario eran.
 */
export async function removeLegacyKeys(): Promise<number> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const legacy = keys.filter(k => k.startsWith(LEGACY_PREFIX));
    if (legacy.length > 0) {
      await AsyncStorage.multiRemove(legacy);
    }
    return legacy.length;
  } catch (error) {
    logger.error('Error borrando llaves antiguas', errorInfo(error));
    return 0;
  }
}
