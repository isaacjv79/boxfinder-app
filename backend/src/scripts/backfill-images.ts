/**
 * Repara fotos guardadas como data URL en Item.imageUrl:
 *  - quita prefijos `data:` duplicados y corrige el mime según los bytes reales,
 *  - convierte HEIC/desconocidos a JPEG si sharp puede,
 *  - genera `thumbnailUrl` cuando falta.
 *
 * Uso (dentro del contenedor):
 *   node dist/scripts/backfill-images.js            # simulación (no escribe)
 *   node dist/scripts/backfill-images.js --apply    # escribe cambios
 *
 * Idempotente, por lotes pequeños (un artículo en memoria a la vez).
 * Nunca imprime base64: solo ids y conteos.
 */
import { PrismaClient } from '@prisma/client';
import {
  DATA_URL_PREFIX,
  declaredMime,
  InvalidImageError,
  makeThumbnailDataUrl,
  normalizeImage,
} from '../common/image.util';

const BATCH_SIZE = 5;

interface Counters {
  revisados: number;
  prefijoDuplicado: number;
  mimeCorregido: number;
  miniaturasGeneradas: number;
  actualizados: number;
  sinCambios: number;
  errores: number;
}

async function main() {
  const apply = process.argv.includes('--apply');
  const prisma = new PrismaClient();
  const c: Counters = {
    revisados: 0,
    prefijoDuplicado: 0,
    mimeCorregido: 0,
    miniaturasGeneradas: 0,
    actualizados: 0,
    sinCambios: 0,
    errores: 0,
  };

  console.log(`Modo: ${apply ? 'APLICAR (escribe en la base)' : 'SIMULACIÓN (--dry-run)'}`);

  try {
    let cursor: string | undefined;
    for (;;) {
      const batch = await prisma.item.findMany({
        where: { imageUrl: { startsWith: DATA_URL_PREFIX } },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: BATCH_SIZE,
        ...(cursor && { skip: 1, cursor: { id: cursor } }),
      });
      if (batch.length === 0) break;
      cursor = batch[batch.length - 1].id;

      for (const { id } of batch) {
        c.revisados++;
        try {
          await processItem(prisma, id, apply, c);
        } catch (error) {
          c.errores++;
          const msg = error instanceof Error ? error.message : String(error);
          console.error(`  [error] ${id}: ${msg.slice(0, 200)}`);
        }
      }
    }
  } finally {
    await prisma.$disconnect();
  }

  console.log('Resultado:');
  for (const [k, v] of Object.entries(c)) console.log(`  ${k}: ${v}`);
  if (!apply) console.log('Nada se escribió. Repite con --apply para guardar.');
}

async function processItem(
  prisma: PrismaClient,
  id: string,
  apply: boolean,
  c: Counters,
) {
  const item = await prisma.item.findUnique({
    where: { id },
    select: { imageUrl: true, thumbnailUrl: true },
  });
  if (!item) return;

  const stored = item.imageUrl;
  const hadDuplicatePrefix = /^\s*data:[^,]{0,100}?,\s*data:/i.test(stored);
  const oldMime = declaredMime(stored);

  let image;
  try {
    image = await normalizeImage(stored);
  } catch (error) {
    if (error instanceof InvalidImageError) {
      c.errores++;
      console.error(`  [inválida] ${id}: ${error.message}`);
      return;
    }
    throw error;
  }

  const data: { imageUrl?: string; thumbnailUrl?: string } = {};
  if (image.dataUrl !== stored) {
    data.imageUrl = image.dataUrl;
    if (hadDuplicatePrefix) c.prefijoDuplicado++;
    if (oldMime !== image.mime) c.mimeCorregido++;
  }
  if (!item.thumbnailUrl) {
    data.thumbnailUrl = await makeThumbnailDataUrl(image.buffer);
    c.miniaturasGeneradas++;
  }

  if (Object.keys(data).length === 0) {
    c.sinCambios++;
    return;
  }
  const what = Object.keys(data).join('+');
  console.log(`  ${apply ? '[actualizado]' : '[pendiente]'} ${id}: ${what}`);
  if (apply) {
    await prisma.item.update({ where: { id }, data });
    c.actualizados++;
  }
}

main().catch((error) => {
  console.error('Falló el script:', error instanceof Error ? error.message : error);
  process.exit(1);
});
