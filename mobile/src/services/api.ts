import axios, {AxiosInstance, AxiosError, InternalAxiosRequestConfig} from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AuthResponse,
  Container,
  ContainerWithItems,
  CreateContainerDto,
  Item,
  CreateItemDto,
  UpdateItemDto,
  BorrowItemDto,
  Team,
  TeamWithMembers,
  User,
} from '../types';
import {API_URL} from './config';
import {offlineStorage} from './offlineStorage';
import {syncQueue, SyncExecutionResult, SyncProcessResult} from './syncQueue';
import {networkStatus} from './networkStatus';
import {isOfflineError, isTimeoutError, isTransientError, getErrorStatus} from './errors';
import {generateTempId, isTempId, TEMP_PREFIX} from './ids';
import {normalizeQrCode} from './qr';
import {setStorageUser, removeLegacyKeys} from './storageScope';
import {logger} from './logger';

// PENDIENTE (seguridad): el token vive en AsyncStorage. Moverlo a Keychain /
// Keystore requiere una dependencia nativa (react-native-keychain + pod install).
const TOKEN_KEY = 'token';
const USER_KEY = 'user';

// Copia en memoria del token guardado: el interceptor no lee AsyncStorage en cada petición.
let cachedToken: string | null = null;

const DEFAULT_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 60_000;

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Un 401 aquí NO cierra sesión (login, registro, contraseña mala al borrar cuenta). */
    skipAuthLogout?: boolean;
    /** Ya se reintentó una vez por timeout. */
    _timeoutRetried?: boolean;
  }
}

// ---------- 401 → cierre de sesión en el store (sin import circular) ----------
let unauthorizedHandler: (() => void) | null = null;
let handlingUnauthorized = false;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

// ---------- marca "vino de la caché" ----------
const cachedResults = new WeakSet<object>();

function markCached<T>(value: T): T {
  if (value && typeof value === 'object') {
    cachedResults.add(value as unknown as object);
  }
  return value;
}

/** true si el valor devuelto por `api` vino de la caché por fallo de red/timeout. */
export function isFromCache(value: unknown): boolean {
  return !!value && typeof value === 'object' && cachedResults.has(value as object);
}

/** Rellena containerName/Location si el backend no los mandó. */
function normalizeDetail(
  detail: ContainerWithItems,
  cached?: ContainerWithItems | null,
): ContainerWithItems {
  return {
    ...detail,
    items: (detail.items ?? []).map(item => ({
      ...item,
      containerName: item.containerName || detail.name,
      containerLocation: item.containerLocation || detail.location,
    })),
    children: detail.children ?? cached?.children ?? [],
  };
}

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_URL,
      timeout: DEFAULT_TIMEOUT_MS,
      headers: {'Content-Type': 'application/json'},
    });

    this.api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
      if (cachedToken) {
        config.headers.Authorization = `Bearer ${cachedToken}`;
      }
      return config;
    });

    this.api.interceptors.response.use(
      response => response,
      async (error: AxiosError) => {
        const config = error.config;

        // GET con timeout: un reintento.
        if (
          config &&
          isTimeoutError(error) &&
          (config.method ?? 'get').toLowerCase() === 'get' &&
          !config._timeoutRetried
        ) {
          config._timeoutRetried = true;
          return this.api.request(config);
        }

        const hadToken = !!config?.headers?.Authorization;
        if (error.response?.status === 401 && hadToken && !config?.skipAuthLogout) {
          await this.clearSession();
          if (unauthorizedHandler && !handlingUnauthorized) {
            handlingUnauthorized = true;
            try {
              unauthorizedHandler();
            } finally {
              handlingUnauthorized = false;
            }
          }
        }
        return Promise.reject(error);
      },
    );
  }

  // ---------- Auth ----------
  async register(email: string, password: string, name: string): Promise<AuthResponse> {
    const response = await this.api.post<AuthResponse>(
      '/auth/register',
      {email: email.trim().toLowerCase(), password, name: name.trim()},
      {skipAuthLogout: true},
    );
    await this.saveAuthData(response.data);
    return response.data;
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const response = await this.api.post<AuthResponse>(
      '/auth/login',
      {email: email.trim().toLowerCase(), password},
      {skipAuthLogout: true},
    );
    await this.saveAuthData(response.data);
    return response.data;
  }

  /** Sesión guardada (token + usuario) o null. Activa el alcance de caché. */
  async getStoredSession(): Promise<{token: string; user: User} | null> {
    await removeLegacyKeys();
    const [token, userStr] = await Promise.all([
      AsyncStorage.getItem(TOKEN_KEY),
      AsyncStorage.getItem(USER_KEY),
    ]);
    if (!token || !userStr) {
      return null;
    }
    try {
      const user = JSON.parse(userStr) as User;
      setStorageUser(user.id);
      cachedToken = token;
      return {token, user};
    } catch {
      return null;
    }
  }

  /** Borra solo el token/usuario; conserva caché y cola (sesión expirada). */
  async clearSession(): Promise<void> {
    cachedToken = null;
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
  }

  /** Cierre de sesión explícito: borra token, caché y cola del usuario. */
  async logout(): Promise<void> {
    await offlineStorage.clearCache();
    await syncQueue.clearQueue();
    await syncQueue.clearFailed();
    await this.clearSession();
    setStorageUser(null);
  }

  /** B5: exige la contraseña; 401 = contraseña incorrecta (no cierra sesión). */
  async deleteAccount(password: string): Promise<{message: string}> {
    const response = await this.api.delete<{message: string}>('/auth/delete-account', {
      data: {password},
      skipAuthLogout: true,
    });
    await this.logout();
    return response.data;
  }

  async getProfile(): Promise<User> {
    const response = await this.api.get<User>('/auth/me');
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(response.data));
    return response.data;
  }

  private async saveAuthData(data: AuthResponse): Promise<void> {
    await AsyncStorage.multiSet([
      [TOKEN_KEY, data.access_token],
      [USER_KEY, JSON.stringify(data.user)],
    ]);
    cachedToken = data.access_token;
    setStorageUser(data.user.id);
  }

  // ---------- Cajas ----------
  async getContainers(): Promise<Container[]> {
    try {
      const response = await this.api.get<Container[]>('/containers');
      // Las cajas creadas sin conexión aún no existen en el servidor: se conservan.
      const cached = await offlineStorage.getContainers();
      const pendingTemp = cached.filter(c => isTempId(c.id));
      const merged = [...response.data, ...pendingTemp];
      await offlineStorage.setContainers(merged);
      return merged;
    } catch (error) {
      if (isTransientError(error)) {
        return markCached(await offlineStorage.getContainers());
      }
      throw error;
    }
  }

  async getContainer(id: string): Promise<ContainerWithItems> {
    const realId = await syncQueue.resolveId(id);
    if (isTempId(realId)) {
      const temp = await offlineStorage.getContainerDetail(realId);
      if (temp) {
        return markCached(temp);
      }
      throw new Error('Esta caja se creó sin conexión y aún no está disponible.');
    }
    try {
      const response = await this.api.get<ContainerWithItems>(
        `/containers/${encodeURIComponent(realId)}`,
      );
      // La caché solo aporta `children` si la respuesta no los trae.
      const cached = response.data.children
        ? null
        : await offlineStorage.getContainerDetail(realId);
      const detail = normalizeDetail(response.data, cached);
      await offlineStorage.setContainerDetail(realId, detail);
      return detail;
    } catch (error) {
      if (isTransientError(error)) {
        const cached = await offlineStorage.getContainerDetail(realId);
        if (cached) {
          return markCached(cached);
        }
      }
      throw error;
    }
  }

  /** B3: acepta el UUID del QR o el id. 404 no existe, 403 sin acceso. */
  async getContainerByQr(qrCode: string): Promise<ContainerWithItems> {
    const code = normalizeQrCode(qrCode);
    try {
      const response = await this.api.get<ContainerWithItems>(
        `/containers/qr/${encodeURIComponent(code)}`,
      );
      const cached = response.data.children
        ? null
        : await offlineStorage.getContainerDetail(response.data.id);
      const detail = normalizeDetail(response.data, cached);
      await offlineStorage.setContainerDetail(detail.id, detail);
      return detail;
    } catch (error) {
      if (isTransientError(error)) {
        const cached = await offlineStorage.findDetailByQrOrId(code);
        if (cached) {
          return markCached(cached);
        }
      }
      throw error;
    }
  }

  async createContainer(data: CreateContainerDto): Promise<Container> {
    const parentId = data.parentId ? await syncQueue.resolveId(data.parentId) : undefined;
    const payload: CreateContainerDto = {...data, parentId};
    // Si el padre aún es temporal, el servidor no lo conoce: va a la cola.
    const parentIsTemp = isTempId(parentId);

    if (networkStatus.getIsConnected() && !parentIsTemp) {
      try {
        const response = await this.api.post<Container>('/containers', payload);
        await offlineStorage.updateContainer(response.data);
        return response.data;
      } catch (error) {
        // Timeout en POST: pudo crearse en el servidor; no se encola para no duplicar.
        if (!isOfflineError(error)) {
          throw error;
        }
      }
    }

    const tempId = generateTempId();
    const now = new Date().toISOString();
    const containers = await offlineStorage.getContainers();
    const parent = parentId ? containers.find(c => c.id === parentId) : undefined;
    const tempContainer: Container = {
      id: tempId,
      name: data.name,
      location: `${data.column}${data.row}`,
      row: data.row,
      column: data.column,
      description: data.description || null,
      qrCode: data.qrCode || `${TEMP_PREFIX}qr-${tempId}`,
      color: data.color || null,
      itemCount: 0,
      parentId: parentId || null,
      parentName: parent?.name ?? null,
      teamId: data.teamId || null,
      teamName: null,
      createdAt: now,
      updatedAt: now,
    };

    await offlineStorage.updateContainer(tempContainer);
    await offlineStorage.setContainerDetail(tempId, {...tempContainer, items: [], children: []});
    await syncQueue.addToQueue('CREATE', 'container', tempId, payload);
    return tempContainer;
  }

  async updateContainer(id: string, data: Partial<CreateContainerDto>): Promise<Container> {
    const realId = await syncQueue.resolveId(id);

    if (networkStatus.getIsConnected() && !isTempId(realId)) {
      try {
        const response = await this.api.put<Container>(
          `/containers/${encodeURIComponent(realId)}`,
          data,
        );
        await offlineStorage.updateContainerEverywhere(response.data);
        return response.data;
      } catch (error) {
        if (!isTransientError(error)) {
          throw error;
        }
      }
    }

    const containers = await offlineStorage.getContainers();
    const existing: Container | null =
      containers.find(c => c.id === realId) ??
      (await offlineStorage.getContainerDetail(realId));
    if (!existing) {
      throw new Error('Sin conexión y esta caja no está guardada en el teléfono.');
    }
    const row = data.row ?? existing.row;
    const column = data.column ?? existing.column;
    const updated: Container = {
      ...existing,
      name: data.name ?? existing.name,
      row,
      column,
      location: data.row !== undefined || data.column !== undefined ? `${column}${row}` : existing.location,
      description: data.description ?? existing.description,
      color: data.color ?? existing.color,
      updatedAt: new Date().toISOString(),
    };
    // Solo los campos de Container (el detalle trae items/children).
    const withDetail = {...updated} as Partial<ContainerWithItems>;
    delete withDetail.items;
    delete withDetail.children;
    delete withDetail.path;
    const plain = withDetail as Container;
    await offlineStorage.updateContainerEverywhere(plain);
    await syncQueue.addToQueue('UPDATE', 'container', realId, data);
    return plain;
  }

  async deleteContainer(id: string): Promise<void> {
    const realId = await syncQueue.resolveId(id);

    if (isTempId(realId)) {
      // Nunca llegó al servidor: cancelar su CREATE (si no, resucita al sincronizar).
      await syncQueue.cancelEntity('container', realId);
      await offlineStorage.deleteContainer(realId);
      return;
    }

    if (networkStatus.getIsConnected()) {
      try {
        await this.api.delete(`/containers/${encodeURIComponent(realId)}`);
        await offlineStorage.deleteContainer(realId);
        return;
      } catch (error) {
        if (!isTransientError(error)) {
          throw error;
        }
      }
    }

    await offlineStorage.deleteContainer(realId);
    await syncQueue.addToQueue('DELETE', 'container', realId, null);
  }

  // ---------- Artículos ----------
  /** Requiere conexión (sube foto). Timeout de 60 s. */
  async addItem(data: CreateItemDto): Promise<Item> {
    const containerId = await syncQueue.resolveId(data.containerId);
    if (isTempId(containerId)) {
      throw new Error('Esta caja aún no se sincroniza. Conéctate y espera a que se suba.');
    }
    const response = await this.api.post<Item>(
      '/items',
      {...data, containerId},
      {timeout: UPLOAD_TIMEOUT_MS},
    );
    await offlineStorage.updateItemInCache(response.data);
    return response.data;
  }

  async searchItems(query: string): Promise<Item[]> {
    try {
      const params = new URLSearchParams({query});
      const response = await this.api.get<Item[]>(`/items/search?${params}`);
      return response.data;
    } catch (error) {
      if (isTransientError(error)) {
        return markCached(await offlineStorage.searchItemsLocally(query));
      }
      throw error;
    }
  }

  /** Artículo con la foto completa (B1). Sin red, devuelve el de la caché. */
  async getItem(id: string): Promise<Item> {
    try {
      const response = await this.api.get<Item>(`/items/${encodeURIComponent(id)}`);
      return response.data;
    } catch (error) {
      if (isTransientError(error)) {
        const cached = await offlineStorage.findItem(id);
        if (cached) {
          return markCached(cached);
        }
      }
      throw error;
    }
  }

  async updateItem(id: string, data: UpdateItemDto): Promise<Item> {
    if (networkStatus.getIsConnected()) {
      try {
        const response = await this.api.put<Item>(`/items/${encodeURIComponent(id)}`, data);
        await offlineStorage.updateItemInCache(response.data);
        return response.data;
      } catch (error) {
        if (!isTransientError(error)) {
          throw error;
        }
      }
    }

    const cached = await offlineStorage.findItem(id);
    if (!cached) {
      throw new Error('Sin conexión y este artículo no está guardado en el teléfono.');
    }
    const updated: Item = {
      ...cached,
      name: data.name ?? cached.name,
      description: data.description ?? cached.description,
      category: data.category ?? cached.category,
      aiTags: data.aiTags ?? cached.aiTags,
      updatedAt: new Date().toISOString(),
    };
    await offlineStorage.updateItemInCache(updated);
    await syncQueue.addToQueue('UPDATE', 'item', id, data);
    return markCached(updated);
  }

  /** containerId es opcional; si se omite se busca en la caché. */
  async deleteItem(id: string, containerId?: string): Promise<void> {
    if (networkStatus.getIsConnected()) {
      try {
        await this.api.delete(`/items/${encodeURIComponent(id)}`);
        await offlineStorage.deleteItemFromCache(id, containerId);
        return;
      } catch (error) {
        if (!isTransientError(error)) {
          throw error;
        }
      }
    }
    await offlineStorage.deleteItemFromCache(id, containerId);
    await syncQueue.addToQueue('DELETE', 'item', id, null);
  }

  /** Requiere conexión. */
  async moveItem(itemId: string, newContainerId: string): Promise<Item> {
    const targetId = await syncQueue.resolveId(newContainerId);
    if (isTempId(targetId)) {
      throw new Error('La caja destino aún no se sincroniza.');
    }
    const previous = await offlineStorage.findItem(itemId);
    const response = await this.api.put<Item>(
      `/items/${encodeURIComponent(itemId)}/move/${encodeURIComponent(targetId)}`,
    );
    await offlineStorage.moveItemInCache(response.data, previous?.containerId);
    return response.data;
  }

  // ---------- Prestados ----------
  async getBorrowedItems(): Promise<Item[]> {
    try {
      const response = await this.api.get<Item[]>('/items/borrowed');
      await offlineStorage.setBorrowedItems(response.data);
      return response.data;
    } catch (error) {
      if (isTransientError(error)) {
        return markCached(await offlineStorage.getBorrowedItems());
      }
      throw error;
    }
  }

  async borrowItem(itemId: string, data: BorrowItemDto): Promise<Item> {
    const response = await this.api.put<Item>(`/items/${encodeURIComponent(itemId)}/borrow`, data);
    await offlineStorage.updateItemInCache(response.data);
    return response.data;
  }

  async returnItem(itemId: string): Promise<Item> {
    const response = await this.api.put<Item>(`/items/${encodeURIComponent(itemId)}/borrow`, {
      isBorrowed: false,
    });
    await offlineStorage.updateItemInCache(response.data);
    return response.data;
  }

  // ---------- Equipos ----------
  async getTeams(): Promise<Team[]> {
    try {
      const response = await this.api.get<Team[]>('/teams');
      await offlineStorage.setTeams(response.data);
      return response.data;
    } catch (error) {
      if (isTransientError(error)) {
        return markCached(await offlineStorage.getTeams());
      }
      throw error;
    }
  }

  async getTeam(id: string): Promise<TeamWithMembers> {
    const response = await this.api.get<TeamWithMembers>(`/teams/${encodeURIComponent(id)}`);
    return response.data;
  }

  async createTeam(name: string): Promise<Team> {
    const response = await this.api.post<Team>('/teams', {name});
    return response.data;
  }

  async updateTeam(id: string, name: string): Promise<Team> {
    const response = await this.api.put<Team>(`/teams/${encodeURIComponent(id)}`, {name});
    return response.data;
  }

  async deleteTeam(id: string): Promise<void> {
    await this.api.delete(`/teams/${encodeURIComponent(id)}`);
  }

  async inviteTeamMember(teamId: string, email: string, role?: string): Promise<any> {
    const response = await this.api.post(`/teams/${encodeURIComponent(teamId)}/members`, {
      email: email.trim().toLowerCase(),
      role: role || 'member',
    });
    return response.data;
  }

  async removeTeamMember(teamId: string, memberId: string): Promise<void> {
    await this.api.delete(
      `/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(memberId)}`,
    );
  }

  // ---------- Sincronización ----------
  /** DELETE que da por cumplido un 404: ya no existe en el servidor. */
  private async deleteIgnoring404(url: string): Promise<void> {
    try {
      await this.api.delete(url);
    } catch (error) {
      if (getErrorStatus(error) !== 404) throw error;
    }
  }

  /** El ejecutor lanza el error; la cola lo clasifica (reintento / 401 / fallida). */
  async processSyncQueue(options?: {ignoreBackoff?: boolean}): Promise<SyncProcessResult> {
    return syncQueue.processQueue(async (operation): Promise<SyncExecutionResult | void> => {
      const id = encodeURIComponent(operation.entityId);
      if (operation.entity === 'container') {
        if (operation.type === 'CREATE') {
          const result = await this.api.post<Container>('/containers', operation.data);
          await offlineStorage.replaceContainerId(operation.entityId, result.data);
          return {realId: result.data.id};
        }
        if (operation.type === 'UPDATE') {
          const result = await this.api.put<Container>(`/containers/${id}`, operation.data);
          await offlineStorage.updateContainerEverywhere(result.data);
          return;
        }
        if (operation.type === 'DELETE') {
          await this.deleteIgnoring404(`/containers/${id}`);
          return;
        }
      }
      if (operation.entity === 'item') {
        if (operation.type === 'UPDATE') {
          const result = await this.api.put<Item>(`/items/${id}`, operation.data);
          await offlineStorage.updateItemInCache(result.data);
          return;
        }
        if (operation.type === 'DELETE') {
          await this.deleteIgnoring404(`/items/${id}`);
          return;
        }
      }
      logger.warn('Operación de sincronización no soportada', operation.entity, operation.type);
      throw new Error(`Operación no soportada: ${operation.type} ${operation.entity}`);
    }, options);
  }
}

export const api = new ApiService();
