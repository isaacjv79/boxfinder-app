import {create} from 'zustand';
import {User, Container, Item} from '../types';
import {api, isFromCache, setUnauthorizedHandler} from '../services/api';
import {syncQueue, SyncProcessResult} from '../services/syncQueue';
import {networkStatus} from '../services/networkStatus';
import {describeApiError, getErrorStatus} from '../services/errors';
import {setStorageUser} from '../services/storageScope';
import {logger, errorInfo} from '../services/logger';

interface AppState {
  // Auth
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** true tras un 401: la pantalla de Login puede avisar «tu sesión expiró». */
  sessionExpired: boolean;

  // Cajas
  containers: Container[];
  containersError: string | null;
  /** true si `containers` vino de la caché por fallo de red/timeout. */
  isOfflineData: boolean;

  // Búsqueda
  searchResults: Item[];
  searchError: string | null;
  /** true si `searchResults` vino de la búsqueda local (sin red). */
  searchFromCache: boolean;

  // Sincronización
  pendingSyncCount: number;
  failedSyncCount: number;

  // Acciones
  loadAuthState: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  /** B5: lanza el error de la API (401 = contraseña incorrecta, NO cierra sesión). */
  deleteAccount: (password: string) => Promise<void>;
  clearSessionExpired: () => void;

  loadContainers: () => Promise<void>;
  addContainer: (
    name: string,
    row: number,
    column: string,
    description?: string,
    color?: string,
    parentId?: string,
    teamId?: string,
    qrCode?: string,
  ) => Promise<Container>;
  deleteContainer: (id: string) => Promise<void>;

  searchItems: (query: string) => Promise<void>;
  clearSearch: () => void;

  updatePendingSyncCount: () => Promise<void>;
  syncPendingOperations: () => Promise<SyncProcessResult>;
  /** Lee la cola real (no el contador en memoria). */
  hasPendingSync: () => Promise<boolean>;
  clearFailedSync: () => Promise<void>;
}

// Estado de datos que se reinicia al cerrar sesión o expirar.
const initialDataState = {
  user: null as User | null,
  isAuthenticated: false,
  containers: [] as Container[],
  containersError: null as string | null,
  isOfflineData: false,
  searchResults: [] as Item[],
  searchError: null as string | null,
  searchFromCache: false,
  pendingSyncCount: 0,
  failedSyncCount: 0,
};

// Descarta respuestas de búsqueda que llegan fuera de orden.
let searchRequestId = 0;

export const useStore = create<AppState>((set, get) => ({
  ...initialDataState,
  isLoading: true,
  sessionExpired: false,

  loadAuthState: async () => {
    try {
      const session = await api.getStoredSession();
      if (!session) {
        set({isLoading: false});
        return;
      }
      const online = await networkStatus.checkConnection();
      if (online) {
        try {
          const user = await api.getProfile();
          set({user, isAuthenticated: true, isLoading: false});
          return;
        } catch (error) {
          if (getErrorStatus(error) === 401) {
            // El interceptor ya llamó al manejador de sesión expirada.
            set({isLoading: false});
            return;
          }
          // Red/timeout/5xx: se entra con la caché.
          logger.warn('No se pudo validar la sesión', errorInfo(error));
        }
      }
      set({
        user: session.user,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error) {
      logger.error('Error cargando sesión', errorInfo(error));
      set({isLoading: false});
    }
  },

  login: async (email, password) => {
    const response = await api.login(email, password);
    set({
      user: response.user,
      isAuthenticated: true,
      sessionExpired: false,
    });
  },

  register: async (email, password, name) => {
    const response = await api.register(email, password, name);
    set({
      user: response.user,
      isAuthenticated: true,
      sessionExpired: false,
    });
  },

  logout: async () => {
    searchRequestId++;
    await api.logout();
    set({...initialDataState, sessionExpired: false, isLoading: false});
  },

  deleteAccount: async password => {
    await api.deleteAccount(password);
    searchRequestId++;
    set({...initialDataState, sessionExpired: false, isLoading: false});
  },

  clearSessionExpired: () => set({sessionExpired: false}),

  loadContainers: async () => {
    try {
      const containers = await api.getContainers();
      set({
        containers,
        containersError: null,
        isOfflineData: isFromCache(containers),
      });
    } catch (error) {
      logger.error('Error cargando cajas', errorInfo(error));
      // Se conserva lo que ya había en pantalla, pero con el error visible.
      set({containersError: describeApiError(error).message});
    }
  },

  addContainer: async (name, row, column, description, color, parentId, teamId, qrCode) => {
    const container = await api.createContainer({
      name,
      row,
      column,
      description,
      color,
      parentId,
      teamId,
      qrCode,
    });
    set(state => ({
      containers: [...state.containers.filter(c => c.id !== container.id), container],
    }));
    return container;
  },

  deleteContainer: async id => {
    await api.deleteContainer(id);
    set(state => ({
      containers: state.containers.filter(c => c.id !== id),
    }));
  },

  searchItems: async query => {
    const requestId = ++searchRequestId;
    if (query.trim().length < 2) {
      set({searchResults: [], searchError: null, searchFromCache: false});
      return;
    }
    try {
      const results = await api.searchItems(query.trim());
      if (requestId !== searchRequestId) {
        return;
      }
      set({
        searchResults: results,
        searchError: null,
        searchFromCache: isFromCache(results),
      });
    } catch (error) {
      if (requestId !== searchRequestId) {
        return;
      }
      logger.error('Error buscando', errorInfo(error));
      set({
        searchResults: [],
        searchError: describeApiError(error).message,
        searchFromCache: false,
      });
    }
  },

  clearSearch: () => {
    searchRequestId++;
    set({searchResults: [], searchError: null, searchFromCache: false});
  },

  updatePendingSyncCount: async () => {
    const [pending, failed] = await Promise.all([
      syncQueue.getPendingCount(),
      syncQueue.getFailedCount(),
    ]);
    set({pendingSyncCount: pending, failedSyncCount: failed});
  },

  syncPendingOperations: async () => {
    const result = await api.processSyncQueue();
    if (result.success > 0 && get().isAuthenticated) {
      await get().loadContainers();
    }
    return result;
  },

  hasPendingSync: () => syncQueue.hasPending(),

  clearFailedSync: () => syncQueue.clearFailed(),
}));

// 401 en cualquier llamada autenticada → sesión expirada. Se conservan caché y
// cola en disco (por usuario) para cuando vuelva a entrar la misma cuenta.
setUnauthorizedHandler(() => {
  searchRequestId++;
  setStorageUser(null);
  useStore.setState({
    ...initialDataState,
    isLoading: false,
    sessionExpired: true,
  });
});

// Contadores de pendientes/fallidas siempre al día.
syncQueue.addListener((pending, failed) => {
  const {pendingSyncCount, failedSyncCount} = useStore.getState();
  if (pendingSyncCount !== pending || failedSyncCount !== failed) {
    useStore.setState({pendingSyncCount: pending, failedSyncCount: failed});
  }
});

// Caja temporal sincronizada → reemplazar el id en pantalla.
syncQueue.addRemapListener((tempId, realId) => {
  useStore.setState(state => ({
    containers: state.containers.map(c => {
      if (c.id === tempId) return {...c, id: realId};
      if (c.parentId === tempId) return {...c, parentId: realId};
      return c;
    }),
  }));
});
