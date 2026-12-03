/**
 * Datos de ejemplo del modo demostración (solo desarrollo). Nunca se empaquetan
 * en un binario de dispositivo: ver `src/dev/demoMode.ts` y `metro.config.js`.
 *
 * Marca única para comprobar que el bundle Release no los contiene:
 * DEMO_DATASET_BOXFINDER_7Q2
 */
import type {
  Container,
  Item,
  TeamWithMembers,
  User,
} from '../../types';

export const DEMO_MARKER = 'DEMO_DATASET_BOXFINDER_7Q2';

export const demoUser: User = {
  id: 'demo-user-lucia',
  email: 'lucia.herrera@ejemplo.com',
  name: 'Lucía Herrera',
};

const day = 24 * 60 * 60 * 1000;
// Fecha fija: las capturas no cambian de un día a otro salvo los «hace N días».
const BASE = Date.parse('2026-11-20T17:30:00.000Z');
const iso = (daysAgo: number) => new Date(BASE - daysAgo * day).toISOString();
const recent = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * day).toISOString();

/** Foto pública con semilla fija (siempre la misma imagen). */
const photo = (seed: string, size: number) =>
  `https://picsum.photos/seed/bf-${seed}/${size}/${size}`;

type BoxSeed = {
  id: string;
  name: string;
  column: string;
  row: number;
  color: string;
  description: string | null;
  parentId: string | null;
  qr: string;
  teamId?: string;
};

const boxSeeds: BoxSeed[] = [
  {
    id: 'box-herramientas',
    name: 'Herramientas',
    column: 'A',
    row: 1,
    color: '#F0541E',
    description: 'Herramienta eléctrica y de mano. Repisa de arriba, junto a la puerta.',
    parentId: null,
    qr: '7f3c2a10-1b2c-4d3e-8f40-000000000001',
  },
  {
    id: 'box-tornilleria',
    name: 'Tornillería',
    column: 'A',
    row: 1,
    color: '#B7791F',
    description: 'Organizador con tornillos, taquetes y clavos por medida.',
    parentId: 'box-herramientas',
    qr: '7f3c2a10-1b2c-4d3e-8f40-000000000002',
  },
  {
    id: 'box-navidad',
    name: 'Navidad',
    column: 'B',
    row: 2,
    color: '#C8321E',
    description: 'Adornos del árbol y nacimiento.',
    parentId: null,
    qr: '7f3c2a10-1b2c-4d3e-8f40-000000000003',
  },
  {
    id: 'box-luces',
    name: 'Luces de Navidad',
    column: 'B',
    row: 2,
    color: '#2F7D4F',
    description: null,
    parentId: 'box-navidad',
    qr: '7f3c2a10-1b2c-4d3e-8f40-000000000004',
  },
  {
    id: 'box-campamento',
    name: 'Cocina de campamento',
    column: 'B',
    row: 2,
    color: '#C9A27A',
    description: 'Todo lo de la parrilla y el campamento de verano.',
    parentId: null,
    qr: '7f3c2a10-1b2c-4d3e-8f40-000000000005',
    teamId: 'team-casa',
  },
  {
    id: 'box-cables',
    name: 'Cables y cargadores',
    column: 'C',
    row: 3,
    color: '#3F4A5A',
    description: null,
    parentId: null,
    qr: '7f3c2a10-1b2c-4d3e-8f40-000000000006',
  },
  {
    id: 'box-documentos',
    name: 'Documentos',
    column: 'C',
    row: 3,
    color: '#2B6CB0',
    description: 'Garantías, facturas y manuales de aparatos.',
    parentId: null,
    qr: '7f3c2a10-1b2c-4d3e-8f40-000000000007',
  },
  {
    id: 'box-juguetes',
    name: 'Juguetes de Mateo',
    column: 'C',
    row: 3,
    color: '#7A4FB5',
    description: null,
    parentId: null,
    qr: '7f3c2a10-1b2c-4d3e-8f40-000000000008',
  },
];

type ItemSeed = [
  name: string,
  category: string,
  tags: string[],
  description: string | null,
  /** false = sin foto (pinta el hueco) */
  hasPhoto?: boolean,
];

const itemSeeds: Record<string, ItemSeed[]> = {
  'box-herramientas': [
    ['Taladro inalámbrico', 'Herramienta', ['taladro', 'bosch', 'batería'], 'Con dos baterías y cargador.'],
    ['Caja de brocas', 'Herramienta', ['brocas', 'metal', 'concreto'], null],
    ['Nivel de burbuja', 'Herramienta', ['nivel', 'medición'], null],
    ['Pistola de silicón', 'Herramienta', ['silicón', 'manualidades'], null],
    ['Flexómetro de 5 m', 'Herramienta', ['medición', 'cinta'], null],
  ],
  'box-tornilleria': [
    ['Taquetes de 1/4', 'Ferretería', ['taquetes', 'pared'], null],
    ['Tornillos para madera', 'Ferretería', ['tornillos', 'madera'], 'Medidas surtidas de 1 a 3 pulgadas.'],
    ['Clavos de acero', 'Ferretería', ['clavos', 'concreto'], null, false],
    ['Abrazaderas', 'Ferretería', ['abrazaderas', 'plomería'], null],
  ],
  'box-navidad': [
    ['Esferas doradas', 'Decoración', ['esferas', 'árbol', 'dorado'], 'Dos cajas de 12.'],
    ['Nacimiento de barro', 'Decoración', ['nacimiento', 'barro', 'frágil'], 'Envuelto en periódico. Frágil.'],
    ['Estrella del árbol', 'Decoración', ['estrella', 'árbol'], null],
    ['Corona para la puerta', 'Decoración', ['corona', 'puerta'], null],
  ],
  'box-luces': [
    ['Serie de luces cálidas', 'Iluminación', ['luces', 'led', 'exterior'], '10 m, para el balcón.'],
    ['Extensión de 3 m', 'Eléctrico', ['extensión', 'cable'], null],
    ['Temporizador de enchufe', 'Eléctrico', ['temporizador', 'enchufe'], null],
  ],
  'box-campamento': [
    ['Casa de campaña para 4', 'Campamento', ['casa de campaña', 'coleman'], null],
    ['Parrilla portátil', 'Cocina', ['parrilla', 'carbón'], null],
    ['Termo de café', 'Cocina', ['termo', 'café'], null],
    ['Linternas frontales', 'Campamento', ['linterna', 'pilas'], 'Tres piezas, pilas AAA.'],
  ],
  'box-cables': [
    ['Cable HDMI de 2 m', 'Electrónica', ['hdmi', 'cable', 'tele'], null],
    ['Cargador USB-C 65 W', 'Electrónica', ['cargador', 'usb-c', 'laptop'], null],
    ['Adaptador de viaje', 'Electrónica', ['adaptador', 'viaje', 'enchufe'], null],
    ['Audífonos viejos', 'Electrónica', ['audífonos'], null, false],
    ['Regulador de voltaje', 'Electrónica', ['regulador', 'computadora'], null],
  ],
  'box-documentos': [
    ['Garantía del refrigerador', 'Documentos', ['garantía', 'refrigerador'], 'Vence en marzo de 2028.'],
    ['Manual de la lavadora', 'Documentos', ['manual', 'lavadora'], null],
    ['Facturas 2025', 'Documentos', ['facturas', 'impuestos'], null],
  ],
  'box-juguetes': [
    ['Bloques de construcción', 'Juguetes', ['bloques', 'lego'], null],
    ['Carritos de metal', 'Juguetes', ['carritos', 'colección'], null],
  ],
};

/** Prestados: 3 artículos a 2 personas. */
const borrowed: Record<string, {to: string; daysAgo: number; note: string | null}> = {
  'Taladro inalámbrico': {to: 'Carlos Méndez', daysAgo: 12, note: 'Para colgar repisas.'},
  'Casa de campaña para 4': {to: 'Carlos Méndez', daysAgo: 3, note: null},
  'Extensión de 3 m': {to: 'Ana Ruiz', daysAgo: 0, note: 'La regresa el lunes.'},
};

export type DemoDb = {
  user: User;
  containers: Container[];
  items: Item[];
  teams: TeamWithMembers[];
};

function slug(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/** Base de datos en memoria. `empty` = cuenta recién creada. */
export function createDemoDb(dataset: 'full' | 'empty'): DemoDb {
  const team: TeamWithMembers = {
    id: 'team-casa',
    name: 'Casa Herrera',
    ownerId: demoUser.id,
    ownerName: demoUser.name,
    memberCount: 3,
    createdAt: iso(90),
    members: [
      {
        id: 'member-lucia',
        userId: demoUser.id,
        userName: demoUser.name,
        userEmail: demoUser.email,
        role: 'admin',
        joinedAt: iso(90),
      },
      {
        id: 'member-diego',
        userId: 'demo-user-diego',
        userName: 'Diego Herrera',
        userEmail: 'diego.herrera@ejemplo.com',
        role: 'member',
        joinedAt: iso(60),
      },
      {
        id: 'member-sofia',
        userId: 'demo-user-sofia',
        userName: 'Sofía Herrera',
        userEmail: 'sofia.herrera@ejemplo.com',
        role: 'member',
        joinedAt: iso(14),
      },
    ],
  };

  if (dataset === 'empty') {
    return {user: demoUser, containers: [], items: [], teams: [team]};
  }

  const byId = new Map(boxSeeds.map(b => [b.id, b]));
  const containers: Container[] = boxSeeds.map((b, i) => ({
    id: b.id,
    name: b.name,
    location: `${b.column}${b.row}`,
    row: b.row,
    column: b.column,
    description: b.description,
    qrCode: b.qr,
    color: b.color,
    itemCount: 0,
    parentId: b.parentId,
    parentName: b.parentId ? byId.get(b.parentId)?.name ?? null : null,
    teamId: b.teamId ?? null,
    teamName: b.teamId ? team.name : null,
    createdAt: iso(60 - i * 5),
    updatedAt: iso(20 - i),
  }));

  const items: Item[] = [];
  let n = 0;
  for (const box of containers) {
    for (const [name, category, tags, description, hasPhoto = true] of itemSeeds[box.id] ?? []) {
      n += 1;
      const seed = slug(name);
      const loan = borrowed[name];
      items.push({
        id: `item-${seed}`,
        name,
        description,
        category,
        imageUrl: hasPhoto ? photo(seed, 300) : '',
        thumbnailUrl: hasPhoto ? photo(seed, 300) : null,
        hasFullImage: hasPhoto,
        aiTags: tags,
        aiConfidence: 0.86,
        containerId: box.id,
        containerName: box.name,
        containerLocation: box.location,
        isBorrowed: !!loan,
        borrowedTo: loan?.to ?? null,
        borrowedAt: loan ? recent(loan.daysAgo) : null,
        borrowedNote: loan?.note ?? null,
        createdAt: iso(40 - n),
        updatedAt: iso(30 - n / 2),
      });
    }
  }
  return {user: demoUser, containers, items, teams: [team]};
}

/** Foto completa (GET /items/:id). */
export function fullPhoto(item: Item): string {
  return item.hasFullImage ? photo(slug(item.name), 1080) : item.imageUrl;
}
