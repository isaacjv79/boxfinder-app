#!/usr/bin/env node
/**
 * Mueve a Cloudinary las fotos de artículos que quedaron guardadas en la base
 * como data URL (pasa cuando el servidor corre sin las llaves CLOUDINARY_*).
 *
 * Usa los mismos parámetros que `ItemsService.uploadToCloudinary`, así que las
 * URLs resultantes son indistinguibles de una subida normal (y el servicio las
 * reconoce como propias al borrar).
 *
 *   node scripts/migrar-fotos-base64-a-cloudinary.js            # simulacro
 *   node scripts/migrar-fotos-base64-a-cloudinary.js --aplicar  # escribe
 *
 * Un artículo a la vez: sube, actualiza esa fila, sigue. Si una subida falla,
 * esa fila queda como estaba. Imprime una línea JSON por artículo (el registro).
 */
const { PrismaClient } = require('@prisma/client');
const { v2: cloudinary } = require('cloudinary');

const FOLDER = 'boxfinder';
// Mismos valores que src/common/image.util.ts.
const THUMBNAIL_MAX_SIDE = 240;
const THUMBNAIL_QUALITY = 60;
const MIN_BYTES = 1024;

const aplicar = process.argv.includes('--aplicar');

async function main() {
  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = process.env;
  if (!cloud_name || !api_key || !api_secret) {
    throw new Error('Faltan las variables CLOUDINARY_*');
  }
  cloudinary.config({ cloud_name, api_key, api_secret });

  const prisma = new PrismaClient();
  try {
    const pendientes = await prisma.item.findMany({
      where: { imageUrl: { startsWith: 'data:' } },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
    console.log(
      JSON.stringify({ modo: aplicar ? 'aplicar' : 'simulacro', pendientes: pendientes.length }),
    );

    let ok = 0;
    let fallos = 0;
    for (const { id } of pendientes) {
      const item = await prisma.item.findUnique({
        where: { id },
        select: { imageUrl: true },
      });
      if (!item || !item.imageUrl.startsWith('data:')) continue;
      const bytes = item.imageUrl.length;
      // Marcadores de prueba (imagen de 1 píxel de las cuentas demo): no son fotos.
      if (bytes < MIN_BYTES) {
        console.log(JSON.stringify({ id, bytes, accion: 'omitida: marcador de prueba' }));
        continue;
      }
      if (!aplicar) {
        console.log(JSON.stringify({ id, bytes, accion: 'subiría' }));
        continue;
      }
      try {
        const subida = await cloudinary.uploader.upload(item.imageUrl, {
          folder: FOLDER,
          eager: [
            {
              width: THUMBNAIL_MAX_SIDE,
              height: THUMBNAIL_MAX_SIDE,
              crop: 'limit',
              quality: THUMBNAIL_QUALITY,
              format: 'jpg',
            },
          ],
        });
        const miniatura = subida.eager?.[0]?.secure_url;
        await prisma.item.update({
          where: { id },
          // Sin miniatura eager se conserva la que ya tenía la fila.
          data: miniatura
            ? { imageUrl: subida.secure_url, thumbnailUrl: miniatura }
            : { imageUrl: subida.secure_url },
        });
        ok += 1;
        console.log(JSON.stringify({ id, bytes, accion: 'movida', imageUrl: subida.secure_url }));
      } catch (error) {
        fallos += 1;
        console.log(
          JSON.stringify({ id, bytes, accion: 'fallo', error: error?.message ?? String(error) }),
        );
      }
    }
    console.log(JSON.stringify({ fin: true, ok, fallos }));
    if (fallos > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => {
  console.error(error?.message ?? error);
  process.exit(1);
});
