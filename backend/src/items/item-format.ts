import { Prisma, PrismaClient } from '@prisma/client';
import { DATA_URL_PREFIX, isDataUrl } from '../common/image.util';

/**
 * Campos de un artículo SIN `imageUrl` (puede pesar MB si es data URL).
 * Las listas usan esto y luego `hydrateImageUrls` trae solo las URLs http.
 */
export const ITEM_LIGHT_SELECT = {
  id: true,
  name: true,
  description: true,
  category: true,
  thumbnailUrl: true,
  aiTags: true,
  aiConfidence: true,
  containerId: true,
  isBorrowed: true,
  borrowedTo: true,
  borrowedAt: true,
  borrowedNote: true,
  createdAt: true,
  updatedAt: true,
  container: { select: { name: true, location: true } },
} satisfies Prisma.ItemSelect;

export type LightItem = Prisma.ItemGetPayload<{
  select: typeof ITEM_LIGHT_SELECT;
}>;

export type ItemWithImage = LightItem & { imageUrl: string };

/** Marcador interno: la imagen guardada es data URL (no se cargó). */
const DATA_MARKER = DATA_URL_PREFIX;

/**
 * Agrega `imageUrl` a artículos ligeros con UNA consulta: solo trae las URLs
 * que no son data URL; las demás quedan marcadas como `data:`.
 */
export async function hydrateImageUrls(
  prisma: Pick<PrismaClient, 'item'>,
  items: LightItem[],
): Promise<ItemWithImage[]> {
  if (items.length === 0) return [];
  const httpRows = await prisma.item.findMany({
    where: {
      id: { in: items.map((i) => i.id) },
      NOT: { imageUrl: { startsWith: DATA_URL_PREFIX } },
    },
    select: { id: true, imageUrl: true },
  });
  const urls = new Map(httpRows.map((r) => [r.id, r.imageUrl]));
  return items.map((i) => ({ ...i, imageUrl: urls.get(i.id) ?? DATA_MARKER }));
}

export interface FormattedItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  imageUrl: string;
  thumbnailUrl: string | null;
  hasFullImage: boolean;
  aiTags: string[];
  aiConfidence: number | null;
  containerId: string;
  containerName: string | null;
  containerLocation: string | null;
  isBorrowed: boolean;
  borrowedTo: string | null;
  borrowedAt: Date | null;
  borrowedNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Formato único de artículo (contrato con la app).
 * - Imagen guardada como data URL → `imageUrl = thumbnailUrl ?? ''`, `hasFullImage: true`
 *   (salvo `full: true`, que solo usa GET /items/:id).
 * - Imagen http → tal cual, `hasFullImage: false`.
 */
export function formatItem(
  item: ItemWithImage,
  opts: { full?: boolean } = {},
): FormattedItem {
  const stored = item.imageUrl ?? '';
  const isData = isDataUrl(stored);
  const imageUrl = isData && !opts.full ? (item.thumbnailUrl ?? '') : stored;
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    category: item.category,
    imageUrl,
    thumbnailUrl: item.thumbnailUrl,
    hasFullImage: isData,
    aiTags: item.aiTags,
    aiConfidence: item.aiConfidence,
    containerId: item.containerId,
    containerName: item.container?.name ?? null,
    containerLocation: item.container?.location ?? null,
    isBorrowed: item.isBorrowed,
    borrowedTo: item.borrowedTo,
    borrowedAt: item.borrowedAt,
    borrowedNote: item.borrowedNote,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}
