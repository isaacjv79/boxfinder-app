jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import AsyncStorage from '@react-native-async-storage/async-storage';
import {offlineStorage} from '../offlineStorage';
import {setStorageUser, removeLegacyKeys} from '../storageScope';
import {Container, ContainerWithItems, Item} from '../../types';

const box = (id: string, extra: Partial<Container> = {}): Container => ({
  id, name: `Caja ${id}`, location: 'A1', row: 1, column: 'A', description: null,
  qrCode: `qr-${id}`, color: null, itemCount: 0, parentId: null, parentName: null,
  teamId: null, teamName: null, createdAt: '', updatedAt: '', ...extra,
});
const item = (id: string, containerId: string, extra: Partial<Item> = {}): Item => ({
  id, name: `Taladro ${id}`, description: null, category: null, imageUrl: 'https://x/t.jpg',
  thumbnailUrl: null, aiTags: ['herramienta'], aiConfidence: null, containerId,
  containerName: '', containerLocation: '', isBorrowed: false, borrowedTo: null,
  borrowedAt: null, borrowedNote: null, createdAt: '', updatedAt: '', ...extra,
});
const detail = (c: Container, items: Item[]): ContainerWithItems => ({...c, items, children: []});

beforeEach(async () => {
  await AsyncStorage.clear();
  setStorageUser('u1');
});

it('guarda un detalle por caja y busca leyendo todos (multiGet)', async () => {
  await offlineStorage.setContainerDetail('c1', detail(box('c1'), [item('i1', 'c1')]));
  await offlineStorage.setContainerDetail('c2', detail(box('c2'), [item('i2', 'c2', {name: 'Martillo'})]));
  const res = await offlineStorage.searchItemsLocally('taladro');
  expect(res.map(i => i.id)).toEqual(['i1']);
  expect(res[0].containerName).toBe('Caja c1');
  expect((await offlineStorage.findDetailByQrOrId('qr-c2'))?.id).toBe('c2');
});

it('no guarda data: URLs grandes', async () => {
  const big = 'data:image/jpeg;base64,' + 'a'.repeat(30000);
  const small = 'data:image/jpeg;base64,abc';
  await offlineStorage.setContainerDetail('c1', detail(box('c1'), [
    item('i1', 'c1', {imageUrl: big}),
    item('i2', 'c1', {imageUrl: small}),
  ]));
  const d = await offlineStorage.getContainerDetail('c1');
  expect(d?.items[0].imageUrl).toBe('');
  expect(d?.items[1].imageUrl).toBe(small);
});

it('otro usuario no ve la caché; clearCache solo borra lo del usuario', async () => {
  await offlineStorage.setContainers([box('c1')]);
  setStorageUser('u2');
  expect(await offlineStorage.getContainers()).toEqual([]);
  await offlineStorage.setContainers([box('c9')]);
  await offlineStorage.clearCache();
  expect(await offlineStorage.getContainers()).toEqual([]);
  setStorageUser('u1');
  expect((await offlineStorage.getContainers()).map(c => c.id)).toEqual(['c1']);
});

it('borra llaves antiguas @boxfinder_*', async () => {
  await AsyncStorage.setItem('@boxfinder_containers', '[]');
  await AsyncStorage.setItem('token', 't');
  expect(await removeLegacyKeys()).toBe(1);
  expect(await AsyncStorage.getItem('token')).toBe('t');
});

it('replaceContainerId mueve detalle e hijos al id real', async () => {
  await offlineStorage.setContainers([box('temp-1'), box('c2', {parentId: 'temp-1'})]);
  await offlineStorage.setContainerDetail('temp-1', detail(box('temp-1'), []));
  await offlineStorage.replaceContainerId('temp-1', box('real-1', {name: 'Real'}));
  const list = await offlineStorage.getContainers();
  expect(list.map(c => c.id).sort()).toEqual(['c2', 'real-1']);
  expect(list.find(c => c.id === 'c2')?.parentId).toBe('real-1');
  expect(await offlineStorage.getContainerDetail('temp-1')).toBeNull();
  expect((await offlineStorage.getContainerDetail('real-1'))?.name).toBe('Real');
});

it('delete y move actualizan el detalle en caché', async () => {
  await offlineStorage.setContainers([box('c1'), box('c2')]);
  await offlineStorage.setContainerDetail('c1', detail(box('c1'), [item('i1', 'c1'), item('i2', 'c1')]));
  await offlineStorage.setContainerDetail('c2', detail(box('c2'), []));
  await offlineStorage.deleteItemFromCache('i2');
  await offlineStorage.moveItemInCache(item('i1', 'c2', {imageUrl: ''}), 'c1');
  expect((await offlineStorage.getContainerDetail('c1'))?.items).toHaveLength(0);
  const c2 = await offlineStorage.getContainerDetail('c2');
  expect(c2?.items[0].imageUrl).toBe('https://x/t.jpg');
  expect((await offlineStorage.getContainers()).find(c => c.id === 'c2')?.itemCount).toBe(1);
});
