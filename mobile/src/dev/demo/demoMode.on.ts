/**
 * Modo demostración — versión ENCENDIDA. Nunca se importa directamente: Metro
 * la pone en lugar de `src/dev/demoMode.ts` (ver ese archivo y metro.config.js).
 *
 * Enganche mínimo con la app, sin editar `src/services` ni `src/store`:
 * - el adaptador de la instancia axios de `api` se sustituye por uno en memoria;
 * - `api.getStoredSession` devuelve una sesión simulada (no se escribe token);
 * - la caché y la cola del usuario demo se vacían en cada arranque.
 */
import {LogBox} from 'react-native';
import type {InitialState, PartialState, NavigationState} from '@react-navigation/native';
import {api} from '../../services/api';
import {offlineStorage} from '../../services/offlineStorage';
import {syncQueue} from '../../services/syncQueue';
import {setStorageUser} from '../../services/storageScope';
import type {DemoMode} from '../demoMode';
import {createDemoDb, demoUser, DEMO_MARKER} from './demoData';
import {createDemoAdapter, DemoNetwork} from './demoAdapter';

type DemoRoute = {name: string; params?: object; tab?: string};
type DemoConfig = {
  enabled?: boolean;
  dataset?: 'full' | 'empty';
  latencyMs?: number;
  hangPattern?: string | null;
  networkDownAfterLoad?: boolean;
  initialRoute?: DemoRoute[];
};

// Archivo local no versionado; Metro solo elige este módulo si existe.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const config: DemoConfig = require('../../../demo.local.json');

function buildInitialState(routes?: DemoRoute[]): InitialState | undefined {
  if (!routes || routes.length === 0) {
    return undefined;
  }
  return {
    index: routes.length - 1,
    routes: routes.map(r =>
      r.tab
        ? {
            name: r.name,
            state: {index: 0, routes: [{name: r.tab}]} as PartialState<NavigationState>,
          }
        : {name: r.name, params: r.params},
    ),
  } as InitialState;
}

async function install(): Promise<void> {
  LogBox.ignoreAllLogs(true);
  const db = createDemoDb(config.dataset ?? 'full');
  const net: DemoNetwork = {
    latencyMs: config.latencyMs ?? 250,
    hangPattern: config.hangPattern ? new RegExp(config.hangPattern) : null,
    down: false,
  };

  // `api.api` es privada en TypeScript; en tiempo de ejecución es la instancia axios.
  const service = api as unknown as {
    api: {defaults: {adapter: unknown}};
    getStoredSession: typeof api.getStoredSession;
  };
  service.api.defaults.adapter = createDemoAdapter(db, net);
  service.getStoredSession = async () => {
    setStorageUser(demoUser.id);
    return {token: 'demo', user: demoUser};
  };

  // Arranque limpio y repetible.
  setStorageUser(demoUser.id);
  await offlineStorage.clearCache();
  await syncQueue.clearQueue();
  await syncQueue.clearFailed();

  if (config.networkDownAfterLoad) {
    // Se llena la caché con red y luego «se cae»: la app muestra datos guardados.
    const containers = await api.getContainers();
    await Promise.all(containers.map(c => api.getContainer(c.id)));
    await api.getBorrowedItems();
    await api.getTeams();
    net.down = true;
  }
  console.log(`[demo] modo demostración activo (${DEMO_MARKER})`);
}

export const demoMode: DemoMode = {
  enabled: config.enabled === true,
  install,
  initialState: buildInitialState(config.initialRoute),
};
