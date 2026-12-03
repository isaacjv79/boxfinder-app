jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../networkStatus', () => ({
  networkStatus: {checkConnection: jest.fn(async () => true), getIsConnected: () => true},
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {syncQueue, classifySyncError, SyncOperation} from '../syncQueue';
import {setStorageUser, scopedKey} from '../storageScope';

const httpErr = (status?: number) => ({
  isAxiosError: true,
  code: status === undefined ? 'ERR_NETWORK' : undefined,
  message: 'x',
  response: status === undefined ? undefined : {status, data: {message: 'Bad'}},
});

beforeEach(async () => {
  await AsyncStorage.clear();
  setStorageUser('user-1');
});

describe('classifySyncError', () => {
  it('red, timeout, 5xx, 429 → retry; 401 → auth; otros 4xx → fail', () => {
    expect(classifySyncError(httpErr())).toBe('retry');
    expect(classifySyncError({isAxiosError: true, code: 'ECONNABORTED'})).toBe('retry');
    expect(classifySyncError(httpErr(500))).toBe('retry');
    expect(classifySyncError(httpErr(429))).toBe('retry');
    expect(classifySyncError(httpErr(401))).toBe('auth');
    expect(classifySyncError(httpErr(400))).toBe('fail');
    expect(classifySyncError(httpErr(404))).toBe('fail');
    expect(classifySyncError(new Error('bug'))).toBe('fail');
  });
});

describe('processQueue', () => {
  it('4xx va a fallidas, no se borra en silencio', async () => {
    await syncQueue.addToQueue('UPDATE', 'item', 'i1', {name: 'a'});
    const r = await syncQueue.processQueue(async () => {
      throw httpErr(400);
    });
    expect(r).toMatchObject({success: 0, failed: 1, retrying: 0});
    const failed = await syncQueue.getFailedOperations();
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({entityId: 'i1', status: 400});
    await syncQueue.clearFailed();
    expect(await syncQueue.getFailedCount()).toBe(0);
  });

  it('red: se queda en cola con backoff y detiene la pasada', async () => {
    await syncQueue.addToQueue('UPDATE', 'item', 'i1', {name: 'a'});
    await syncQueue.addToQueue('UPDATE', 'item', 'i2', {name: 'b'});
    const executor = jest.fn(async () => {
      throw httpErr();
    });
    const r = await syncQueue.processQueue(executor);
    expect(executor).toHaveBeenCalledTimes(1);
    expect(r.retrying).toBe(2);
    const q = await syncQueue.getQueue();
    expect(q[0].retries).toBe(1);
    expect(q[0].nextAttemptAt).toBeGreaterThan(Date.now());
  });

  it('401 detiene sin consumir reintento', async () => {
    await syncQueue.addToQueue('DELETE', 'item', 'i1', null);
    const r = await syncQueue.processQueue(async () => {
      throw httpErr(401);
    });
    expect(r.stoppedByAuth).toBe(true);
    const q = await syncQueue.getQueue();
    expect(q).toHaveLength(1);
    expect(q[0].retries).toBe(0);
  });

  it('mapa temporal→real reescribe entityId y parentId pendientes', async () => {
    await syncQueue.addToQueue('CREATE', 'container', 'temp-A', {name: 'A', row: 1, column: 'A'});
    await syncQueue.addToQueue('CREATE', 'container', 'temp-B', {name: 'B', parentId: 'temp-A'});
    await syncQueue.addToQueue('UPDATE', 'container', 'temp-A', {name: 'A2'});

    const seen: SyncOperation[] = [];
    const remaps: Array<[string, string]> = [];
    const off = syncQueue.addRemapListener((t, r) => remaps.push([t, r]));
    await syncQueue.processQueue(async op => {
      seen.push(op);
      if (op.type === 'CREATE') {
        return {realId: op.entityId === 'temp-A' ? 'real-A' : 'real-B'};
      }
    });
    off();

    // El UPDATE se fusionó en el CREATE de A.
    expect(seen[0]).toMatchObject({entityId: 'temp-A', data: {name: 'A2'}});
    // B se envió con el parentId ya real.
    expect(seen[1]).toMatchObject({entityId: 'temp-B', data: {parentId: 'real-A'}});
    expect(remaps).toEqual([
      ['temp-A', 'real-A'],
      ['temp-B', 'real-B'],
    ]);
    expect(await syncQueue.resolveId('temp-A')).toBe('real-A');
    expect(await syncQueue.getPendingCount()).toBe(0);

    // Una operación posterior con el id temporal se traduce al real.
    await syncQueue.addToQueue('UPDATE', 'container', 'temp-A', {name: 'A3'});
    expect((await syncQueue.getQueue())[0].entityId).toBe('real-A');
  });

  it('borrar una caja temporal cancela su CREATE', async () => {
    await syncQueue.addToQueue('CREATE', 'container', 'temp-X', {name: 'X'});
    await syncQueue.addToQueue('UPDATE', 'container', 'temp-X', {name: 'Y'});
    expect(await syncQueue.cancelEntity('container', 'temp-X')).toBe(1);
    expect(await syncQueue.getPendingCount()).toBe(0);
  });

  it('las llaves llevan servidor y usuario; otro usuario no ve la cola', async () => {
    await syncQueue.addToQueue('DELETE', 'item', 'i1', null);
    expect(scopedKey('sync_queue')).toBe('@bf:boxfinder-api.mefimports.com:user-1:sync_queue');
    setStorageUser('user-2');
    expect(await syncQueue.getPendingCount()).toBe(0);
  });

  it('escrituras concurrentes no se pisan (mutex)', async () => {
    await Promise.all(
      Array.from({length: 20}, (_, i) => syncQueue.addToQueue('DELETE', 'item', `i${i}`, null)),
    );
    expect(await syncQueue.getPendingCount()).toBe(20);
  });
});
