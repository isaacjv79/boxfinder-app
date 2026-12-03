/**
 * Adaptador de axios que responde en memoria como el backend real (solo
 * desarrollo). Cubre todas las rutas que usa `src/services/api.ts`.
 */
import {AxiosError} from 'axios';
import type {
  AxiosAdapter,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import type {Container, ContainerWithItems, Item, TeamWithMembers} from '../../types';
import {normalizeQrCode} from '../../services/qr';
import {DemoDb, fullPhoto} from './demoData';

export type DemoNetwork = {
  /** Latencia simulada de cada respuesta (ms). */
  latencyMs: number;
  /** Peticiones `MÉTODO /ruta` que coinciden nunca responden (estado «cargando»). */
  hangPattern: RegExp | null;
  /** true = falla todo como sin red (la app usa su caché). */
  down: boolean;
};

let seq = 1000;
const newId = (prefix: string) => `${prefix}-${++seq}`;
const now = () => new Date().toISOString();

function fail(config: InternalAxiosRequestConfig, status: number, message: string): never {
  const response = {
    data: {statusCode: status, message},
    status,
    statusText: String(status),
    headers: {},
    config,
  } as AxiosResponse;
  throw new AxiosError(message, String(status), config, null, response);
}

function body(config: InternalAxiosRequestConfig): any {
  if (typeof config.data === 'string') {
    try {
      return JSON.parse(config.data);
    } catch {
      return {};
    }
  }
  return config.data ?? {};
}

export function createDemoAdapter(db: DemoDb, net: DemoNetwork): AxiosAdapter {
  const countItems = (c: Container): Container => ({
    ...c,
    itemCount: db.items.filter(i => i.containerId === c.id).length,
    parentName: c.parentId
      ? db.containers.find(p => p.id === c.parentId)?.name ?? null
      : null,
  });

  const lightItem = (i: Item): Item => ({...i});

  const pathOf = (c: Container): string => {
    const parts: string[] = [];
    let cur: Container | undefined = c;
    const seen = new Set<string>();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      parts.unshift(cur.name);
      cur = cur.parentId ? db.containers.find(p => p.id === cur!.parentId) : undefined;
    }
    return parts.join(' > ');
  };

  const detail = (c: Container): ContainerWithItems => ({
    ...countItems(c),
    items: db.items.filter(i => i.containerId === c.id).map(lightItem),
    children: db.containers
      .filter(ch => ch.parentId === c.id)
      .map(ch => ({id: ch.id, name: ch.name, location: ch.location})),
    path: pathOf(c),
  });

  const findBox = (config: InternalAxiosRequestConfig, id: string) =>
    db.containers.find(c => c.id === id) ?? fail(config, 404, 'Caja no encontrada');
  const findItem = (config: InternalAxiosRequestConfig, id: string) =>
    db.items.find(i => i.id === id) ?? fail(config, 404, 'Artículo no encontrado');
  const findTeam = (config: InternalAxiosRequestConfig, id: string) =>
    db.teams.find(t => t.id === id) ?? fail(config, 404, 'Equipo no encontrado');

  const teamSummary = (t: TeamWithMembers) => {
    const {members, ...rest} = t;
    return {...rest, memberCount: members.length};
  };

  const route = (config: InternalAxiosRequestConfig): unknown => {
    const method = (config.method ?? 'get').toUpperCase();
    const [rawPath, query = ''] = (config.url ?? '').split('?');
    const path = rawPath.replace(/^https?:\/\/[^/]+/, '').replace(/^\/api/, '');
    const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
    const data = body(config);

    // ---- auth ----
    if (path === '/auth/me' && method === 'GET') return db.user;
    if (path === '/auth/delete-account' && method === 'DELETE') {
      return {message: 'Cuenta borrada'};
    }

    // ---- cajas ----
    if (seg[0] === 'containers') {
      if (seg.length === 1 && method === 'GET') return db.containers.map(countItems);
      if (seg.length === 1 && method === 'POST') {
        const code = data.qrCode ? normalizeQrCode(data.qrCode) : null;
        if (code && db.containers.some(c => c.qrCode === code)) {
          fail(config, 409, 'Esa etiqueta ya está en uso en otra caja.');
        }
        const created: Container = {
          id: newId('box'),
          name: data.name,
          location: `${data.column}${data.row}`,
          row: data.row,
          column: data.column,
          description: data.description || null,
          qrCode: code ?? `7f3c2a10-1b2c-4d3e-8f40-${String(seq).padStart(12, '0')}`,
          color: data.color || null,
          itemCount: 0,
          parentId: data.parentId || null,
          parentName: null,
          teamId: data.teamId || null,
          teamName: null,
          createdAt: now(),
          updatedAt: now(),
        };
        db.containers.push(created);
        return countItems(created);
      }
      if (seg[1] === 'qr' && seg[2] && method === 'GET') {
        const code = normalizeQrCode(seg[2]);
        const box = db.containers.find(c => c.qrCode === code || c.id === code);
        return box ? detail(box) : fail(config, 404, 'Esta etiqueta no pertenece a ninguna caja');
      }
      if (seg.length === 2) {
        const box = findBox(config, seg[1]);
        if (method === 'GET') return detail(box);
        if (method === 'PUT') {
          Object.assign(box, {
            ...('name' in data && {name: data.name}),
            ...('description' in data && {description: data.description || null}),
            ...('color' in data && {color: data.color}),
            ...('row' in data && {row: data.row}),
            ...('column' in data && {column: data.column}),
            ...('parentId' in data && {parentId: data.parentId || null}),
            updatedAt: now(),
          });
          box.location = `${box.column}${box.row}`;
          return countItems(box);
        }
        if (method === 'DELETE') {
          db.containers = db.containers.filter(c => c.id !== box.id);
          db.containers.forEach(c => {
            if (c.parentId === box.id) c.parentId = null;
          });
          db.items = db.items.filter(i => i.containerId !== box.id);
          return {};
        }
      }
    }

    // ---- artículos ----
    if (seg[0] === 'items') {
      if (seg.length === 1 && method === 'POST') {
        const box = findBox(config, data.containerId);
        const uri = `data:image/jpeg;base64,${data.imageBase64}`;
        const item: Item = {
          id: newId('item'),
          name: data.name || 'Artículo nuevo',
          description: data.description || null,
          category: data.category || 'Sin categoría',
          imageUrl: uri,
          thumbnailUrl: uri,
          hasFullImage: true,
          aiTags: ['nuevo'],
          aiConfidence: 0.8,
          containerId: box.id,
          containerName: box.name,
          containerLocation: box.location,
          isBorrowed: false,
          borrowedTo: null,
          borrowedAt: null,
          borrowedNote: null,
          createdAt: now(),
          updatedAt: now(),
        };
        db.items.unshift(item);
        return item;
      }
      if (seg[1] === 'search' && method === 'GET') {
        // RN no implementa URLSearchParams.get: se lee a mano.
        const match = /(?:^|&)query=([^&]*)/.exec(query);
        const q = match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : '';
        const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
        return db.items
          .filter(i =>
            terms.every((term: string) =>
              [i.name, i.description ?? '', i.category ?? '', ...i.aiTags].some(f =>
                f.toLowerCase().includes(term),
              ),
            ),
          )
          .map(lightItem);
      }
      if (seg[1] === 'borrowed' && method === 'GET') {
        return db.items.filter(i => i.isBorrowed).map(lightItem);
      }
      if (seg.length === 2) {
        const item = findItem(config, seg[1]);
        if (method === 'GET') return {...item, imageUrl: fullPhoto(item)};
        if (method === 'PUT') {
          Object.assign(item, {
            ...('name' in data && {name: data.name}),
            ...('description' in data && {description: data.description || null}),
            ...('category' in data && {category: data.category || null}),
            ...('aiTags' in data && {aiTags: data.aiTags}),
            updatedAt: now(),
          });
          return lightItem(item);
        }
        if (method === 'DELETE') {
          db.items = db.items.filter(i => i.id !== item.id);
          return {};
        }
      }
      if (seg.length === 3 && seg[2] === 'borrow' && method === 'PUT') {
        const item = findItem(config, seg[1]);
        Object.assign(item, {
          isBorrowed: !!data.isBorrowed,
          borrowedTo: data.isBorrowed ? data.borrowedTo ?? null : null,
          borrowedNote: data.isBorrowed ? data.borrowedNote ?? null : null,
          borrowedAt: data.isBorrowed ? item.borrowedAt ?? now() : null,
          updatedAt: now(),
        });
        return lightItem(item);
      }
      if (seg.length === 4 && seg[2] === 'move' && method === 'PUT') {
        const item = findItem(config, seg[1]);
        const box = findBox(config, seg[3]);
        Object.assign(item, {
          containerId: box.id,
          containerName: box.name,
          containerLocation: box.location,
        });
        return lightItem(item);
      }
    }

    // ---- equipos ----
    if (seg[0] === 'teams') {
      if (seg.length === 1 && method === 'GET') return db.teams.map(teamSummary);
      if (seg.length === 1 && method === 'POST') {
        const team: TeamWithMembers = {
          id: newId('team'),
          name: data.name,
          ownerId: db.user.id,
          ownerName: db.user.name,
          memberCount: 1,
          createdAt: now(),
          members: [
            {
              id: newId('member'),
              userId: db.user.id,
              userName: db.user.name,
              userEmail: db.user.email,
              role: 'admin',
              joinedAt: now(),
            },
          ],
        };
        db.teams.push(team);
        return teamSummary(team);
      }
      const team = seg[1] ? findTeam(config, seg[1]) : null;
      if (team && seg.length === 2) {
        if (method === 'GET') return {...team, memberCount: team.members.length};
        if (method === 'PUT') {
          team.name = data.name;
          return teamSummary(team);
        }
        if (method === 'DELETE') {
          db.teams = db.teams.filter(x => x.id !== team.id);
          return {};
        }
      }
      if (team && seg[2] === 'members') {
        if (seg.length === 3 && method === 'POST') {
          const email = String(data.email ?? '');
          if (team.members.some(m => m.userEmail === email)) {
            fail(config, 409, 'Esa persona ya es parte del equipo.');
          }
          if (!email.endsWith('@ejemplo.com')) {
            fail(config, 404, 'No hay ninguna cuenta con ese correo.');
          }
          const local = email.split('@')[0].split('.')[0];
          const member = {
            id: newId('member'),
            userId: newId('demo-user'),
            userName: local.charAt(0).toUpperCase() + local.slice(1),
            userEmail: email,
            role: data.role || 'member',
            joinedAt: now(),
          };
          team.members.push(member);
          return member;
        }
        if (seg.length === 4 && method === 'DELETE') {
          team.members = team.members.filter(m => m.id !== seg[3]);
          return {};
        }
      }
    }

    return fail(config, 404, `Ruta demo sin implementar: ${method} ${path}`);
  };

  return config =>
    new Promise((resolve, reject) => {
      const method = (config.method ?? 'get').toUpperCase();
      const key = `${method} ${(config.url ?? '').split('?')[0]}`;
      if (net.hangPattern && net.hangPattern.test(key)) {
        return; // Nunca responde: la pantalla se queda «cargando».
      }
      setTimeout(() => {
        if (net.down) {
          reject(new AxiosError('Network Error', AxiosError.ERR_NETWORK, config, {}));
          return;
        }
        try {
          const data = route(config);
          // Copia profunda: la app no debe poder mutar la «base de datos».
          resolve({
            data: data === undefined ? {} : JSON.parse(JSON.stringify(data)),
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          });
        } catch (error) {
          reject(error);
        }
      }, net.latencyMs);
    });
}
