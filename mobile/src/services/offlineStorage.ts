import AsyncStorage from '@react-native-async-storage/async-storage';
import {Container, ContainerWithItems, Item, Team} from '../types';
import {scopePrefix, readJson, writeJson, removeKey} from './storageScope';
import {normalizeQrCode} from './qr';
import {logger, errorInfo} from './logger';

// Llaves (siempre con prefijo servidor+usuario, ver storageScope.ts).
const KEYS = {
  CONTAINERS: 'containers',
  DETAIL_PREFIX: 'detail_',
  BORROWED_ITEMS: 'borrowed_items',
  TEAMS: 'teams',
};

// Fotos embebidas como data: URL más grandes que esto no se guardan en caché
// (llenan AsyncStorage). Se guarda '' y la foto se pide al volver la red.
const MAX_DATA_URL_LENGTH = 20 * 1024;

function stripHeavyImage(url: string | null | undefined): string {
  if (typeof url !== 'string') {
    return '';
  }
  if (url.startsWith('data:') && url.length > MAX_DATA_URL_LENGTH) {
    return '';
  }
  return url;
}

export function sanitizeItemForCache(item: Item): Item {
  return {
    ...item,
    imageUrl: stripHeavyImage(item.imageUrl),
    thumbnailUrl: item.thumbnailUrl ? stripHeavyImage(item.thumbnailUrl) || null : null,
  };
}

function sanitizeDetail(detail: ContainerWithItems): ContainerWithItems {
  return {...detail, items: (detail.items ?? []).map(sanitizeItemForCache)};
}

/** Conserva la foto ya cacheada si la respuesta nueva trae imageUrl vacío. */
function mergeItem(previous: Item | undefined, next: Item): Item {
  if (!previous) {
    return next;
  }
  return {
    ...previous,
    ...next,
    imageUrl: next.imageUrl || previous.imageUrl,
    thumbnailUrl: next.thumbnailUrl ?? previous.thumbnailUrl,
  };
}

const detailName = (containerId: string) => KEYS.DETAIL_PREFIX + containerId;

class OfflineStorage {
  // ---------- Lista de cajas ----------
  async getContainers(): Promise<Container[]> {
    return readJson<Container[]>(KEYS.CONTAINERS, []);
  }

  async setContainers(containers: Container[]): Promise<void> {
    await writeJson(KEYS.CONTAINERS, containers);
  }

  async updateContainer(container: Container): Promise<void> {
    const containers = await this.getContainers();
    const index = containers.findIndex(c => c.id === container.id);
    if (index >= 0) {
      containers[index] = {...containers[index], ...container};
    } else {
      containers.push(container);
    }
    await this.setContainers(containers);
  }

  /** Actualiza la caja en la lista y los campos de cabecera de su detalle. */
  async updateContainerEverywhere(container: Container): Promise<void> {
    await this.updateContainer(container);
    const detail = await this.getContainerDetail(container.id);
    if (detail) {
      await this.setContainerDetail(container.id, {
        ...detail,
        ...container,
        items: detail.items,
        children: detail.children,
      });
    }
  }

  async deleteContainer(containerId: string): Promise<void> {
    const containers = await this.getContainers();
    await this.setContainers(containers.filter(c => c.id !== containerId));
    await this.removeContainerDetail(containerId);
  }

  private async setItemCount(containerId: string, count: number): Promise<void> {
    const containers = await this.getContainers();
    const index = containers.findIndex(c => c.id === containerId);
    if (index >= 0 && containers[index].itemCount !== count) {
      containers[index] = {...containers[index], itemCount: count};
      await writeJson(KEYS.CONTAINERS, containers);
    }
  }

  // ---------- Detalle por caja (una llave por caja) ----------
  async getContainerDetail(containerId: string): Promise<ContainerWithItems | null> {
    return readJson<ContainerWithItems | null>(detailName(containerId), null);
  }

  async setContainerDetail(containerId: string, detail: ContainerWithItems): Promise<void> {
    await writeJson(detailName(containerId), sanitizeDetail(detail));
  }

  async removeContainerDetail(containerId: string): Promise<void> {
    await removeKey(detailName(containerId));
  }

  /** Todos los detalles en caché del usuario actual (multiGet). */
  async getAllContainerDetails(): Promise<ContainerWithItems[]> {
    const prefix = scopePrefix();
    if (!prefix) {
      return [];
    }
    try {
      const detailPrefix = prefix + KEYS.DETAIL_PREFIX;
      const keys = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(detailPrefix));
      if (keys.length === 0) {
        return [];
      }
      const pairs = await AsyncStorage.multiGet(keys);
      const details: ContainerWithItems[] = [];
      for (const [, value] of pairs) {
        if (!value) continue;
        try {
          details.push(JSON.parse(value));
        } catch {
          // llave corrupta: se ignora
        }
      }
      return details;
    } catch (error) {
      logger.error('Error leyendo detalles en caché', errorInfo(error));
      return [];
    }
  }

  /**
   * Busca un detalle por código QR o por id (para escaneo sin conexión).
   * `code` ya viene normalizado; el QR guardado se normaliza igual que en el servidor.
   */
  async findDetailByQrOrId(code: string): Promise<ContainerWithItems | null> {
    const direct = await this.getContainerDetail(code);
    if (direct) {
      return direct;
    }
    const details = await this.getAllContainerDetails();
    return (
      details.find(d => (d.qrCode && normalizeQrCode(d.qrCode) === code) || d.id === code) ??
      null
    );
  }

  /** Busca un artículo en todos los detalles en caché. */
  async findItem(itemId: string): Promise<Item | null> {
    const details = await this.getAllContainerDetails();
    for (const detail of details) {
      const item = (detail.items ?? []).find(i => i.id === itemId);
      if (item) {
        return item;
      }
    }
    return null;
  }

  // ---------- Artículos ----------
  /** Inserta o reemplaza el artículo en el detalle de su caja y en prestados. */
  async updateItemInCache(item: Item): Promise<void> {
    const detail = await this.getContainerDetail(item.containerId);
    if (detail) {
      const items = detail.items ?? [];
      const index = items.findIndex(i => i.id === item.id);
      if (index >= 0) {
        items[index] = mergeItem(items[index], item);
      } else {
        items.push(item);
      }
      await this.setContainerDetail(item.containerId, {
        ...detail,
        items,
        itemCount: items.length,
      });
      await this.setItemCount(item.containerId, items.length);
    }
    await this.syncBorrowed(item);
  }

  private async syncBorrowed(item: Item): Promise<void> {
    const borrowed = await this.getBorrowedItems();
    const index = borrowed.findIndex(i => i.id === item.id);
    if (item.isBorrowed) {
      if (index >= 0) {
        borrowed[index] = mergeItem(borrowed[index], item);
      } else {
        borrowed.push(item);
      }
      await this.setBorrowedItems(borrowed);
    } else if (index >= 0) {
      borrowed.splice(index, 1);
      await this.setBorrowedItems(borrowed);
    }
  }

  /** Quita el artículo del detalle (busca la caja si no se indica). */
  async deleteItemFromCache(itemId: string, containerId?: string): Promise<void> {
    let targetId = containerId;
    if (!targetId) {
      const item = await this.findItem(itemId);
      targetId = item?.containerId;
    }
    if (targetId) {
      const detail = await this.getContainerDetail(targetId);
      if (detail) {
        const items = (detail.items ?? []).filter(i => i.id !== itemId);
        await this.setContainerDetail(targetId, {...detail, items, itemCount: items.length});
        await this.setItemCount(targetId, items.length);
      }
    }
    const borrowed = await this.getBorrowedItems();
    if (borrowed.some(i => i.id === itemId)) {
      await this.setBorrowedItems(borrowed.filter(i => i.id !== itemId));
    }
  }

  /** Mueve el artículo de una caja a otra en la caché. */
  async moveItemInCache(item: Item, fromContainerId: string | undefined): Promise<void> {
    const fromDetail = fromContainerId ? await this.getContainerDetail(fromContainerId) : null;
    const previous = fromDetail?.items?.find(i => i.id === item.id);
    const sameContainer = fromContainerId === item.containerId;
    if (fromContainerId && !sameContainer) {
      await this.deleteItemFromCache(item.id, fromContainerId);
    }
    // Misma caja: nada la modificó desde la lectura anterior.
    const target = sameContainer ? fromDetail : await this.getContainerDetail(item.containerId);
    const merged = mergeItem(previous, {
      ...item,
      containerName: item.containerName || target?.name || '',
      containerLocation: item.containerLocation || target?.location || '',
    });
    await this.updateItemInCache(merged);
  }

  // ---------- Prestados ----------
  async getBorrowedItems(): Promise<Item[]> {
    return readJson<Item[]>(KEYS.BORROWED_ITEMS, []);
  }

  async setBorrowedItems(items: Item[]): Promise<void> {
    await writeJson(KEYS.BORROWED_ITEMS, items.map(sanitizeItemForCache));
  }

  // ---------- Equipos ----------
  async getTeams(): Promise<Team[]> {
    return readJson<Team[]>(KEYS.TEAMS, []);
  }

  async setTeams(teams: Team[]): Promise<void> {
    await writeJson(KEYS.TEAMS, teams);
  }

  // ---------- Ids temporales ----------
  /** Sustituye una caja temporal por la real (lista, detalle e hijos). */
  async replaceContainerId(tempId: string, real: Container): Promise<void> {
    const containers = await this.getContainers();
    const replaced = containers
      .filter(c => c.id !== real.id)
      .map(c => {
        if (c.id === tempId) {
          return {...c, ...real};
        }
        if (c.parentId === tempId) {
          return {...c, parentId: real.id, parentName: real.name};
        }
        return c;
      });
    if (!replaced.some(c => c.id === real.id)) {
      replaced.push(real);
    }
    await this.setContainers(replaced);

    const tempDetail = await this.getContainerDetail(tempId);
    if (tempDetail) {
      await this.setContainerDetail(real.id, {
        ...tempDetail,
        ...real,
        items: (tempDetail.items ?? []).map(i => ({...i, containerId: real.id})),
        children: tempDetail.children ?? [],
      });
      await this.removeContainerDetail(tempId);
    }
  }

  // ---------- Búsqueda local ----------
  async searchItemsLocally(query: string): Promise<Item[]> {
    const lowerQuery = query.toLowerCase();
    const results: Item[] = [];
    const details = await this.getAllContainerDetails();
    for (const detail of details) {
      for (const item of detail.items ?? []) {
        if (
          item.name?.toLowerCase().includes(lowerQuery) ||
          item.description?.toLowerCase().includes(lowerQuery) ||
          item.category?.toLowerCase().includes(lowerQuery) ||
          item.aiTags?.some(tag => tag.toLowerCase().includes(lowerQuery))
        ) {
          results.push({
            ...item,
            containerName: item.containerName || detail.name,
            containerLocation: item.containerLocation || detail.location,
          });
        }
      }
    }
    return results;
  }

  /** Borra TODO lo del usuario actual en este servidor (caché y cola). */
  async clearCache(): Promise<void> {
    const prefix = scopePrefix();
    if (!prefix) {
      return;
    }
    try {
      const keys = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(prefix));
      if (keys.length > 0) {
        await AsyncStorage.multiRemove(keys);
      }
    } catch (error) {
      logger.error('Error limpiando caché', errorInfo(error));
    }
  }
}

export const offlineStorage = new OfflineStorage();
