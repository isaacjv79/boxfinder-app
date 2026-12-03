import sharp from 'sharp';

// Memoria limitada en producción (384 MB): sin caché de libvips y un hilo.
sharp.cache(false);
sharp.concurrency(1);

export type ImageMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/gif'
  | 'image/heic';

/** Mimes que Anthropic acepta tal cual. */
export type AnthropicImageMime = Exclude<ImageMime, 'image/heic'>;

/** ~12 MB de texto base64. */
export const MAX_IMAGE_BASE64_LENGTH = 12 * 1024 * 1024;

/** Prefijo de un data URL. */
export const DATA_URL_PREFIX = 'data:';

/** ¿El valor guardado/recibido es un data URL (y no una URL http)? */
export function isDataUrl(value: string): boolean {
  return value.startsWith(DATA_URL_PREFIX);
}

const DATA_PREFIX_RE = /^data:[^,]{0,100}?,/i;

export const THUMBNAIL_MAX_SIDE = 240;
/** Tope de píxeles al decodificar: frena imágenes «bomba» (pocas KB, miles de MP). */
const SHARP_INPUT = { limitInputPixels: 40_000_000 } as const;
export const THUMBNAIL_QUALITY = 60;

/**
 * Quita cualquier prefijo `data:...;base64,` (las veces que venga repetido)
 * y los espacios/saltos de línea del base64.
 */
export function stripDataUrlPrefix(input: string): string {
  let value = (input ?? '').trim();
  let guard = 0;
  while (DATA_PREFIX_RE.test(value) && guard < 10) {
    value = value.replace(DATA_PREFIX_RE, '').trim();
    guard++;
  }
  return value.replace(/\s+/g, '');
}

/** Devuelve el mime declarado en el ÚLTIMO prefijo data: (el más interno). */
export function declaredMime(input: string): string | null {
  let value = (input ?? '').trim();
  let mime: string | null = null;
  let guard = 0;
  let m: RegExpMatchArray | null;
  while ((m = value.match(/^data:([^;,]*)[^,]{0,100}?,/i)) && guard < 10) {
    mime = m[1].toLowerCase() || null;
    value = value.slice(m[0].length).trim();
    guard++;
  }
  return mime;
}

/** Detecta el tipo real por magic bytes. */
export function detectImageMime(buf: Buffer): ImageMime | null {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buf.toString('ascii', 0, 4) === 'GIF8') return 'image/gif';
  if (buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12).toLowerCase();
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heim', 'heis'].includes(brand)) {
      return 'image/heic';
    }
  }
  return null;
}

export class InvalidImageError extends Error {}

export interface NormalizedImage {
  /** base64 limpio, sin prefijo. */
  base64: string;
  buffer: Buffer;
  mime: AnthropicImageMime;
  /** data URL con UN solo prefijo y el mime real. */
  dataUrl: string;
}

/**
 * Limpia el base64 recibido (prefijos repetidos), detecta el mime real y,
 * si es HEIC o desconocido, intenta convertirlo a JPEG con sharp.
 * Lanza InvalidImageError si no es una imagen utilizable.
 */
export async function normalizeImage(input: string): Promise<NormalizedImage> {
  const base64 = stripDataUrlPrefix(input);
  if (!base64 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(base64)) {
    throw new InvalidImageError('La imagen no es un base64 válido');
  }
  let buffer: Buffer = Buffer.from(base64, 'base64');
  let mime = detectImageMime(buffer);

  if (mime === 'image/heic' || mime === null) {
    try {
      buffer = await sharp(buffer, SHARP_INPUT).rotate().jpeg({ quality: 85 }).toBuffer();
      mime = 'image/jpeg';
    } catch {
      throw new InvalidImageError(
        'Formato de imagen no soportado (usa JPEG, PNG o WebP)',
      );
    }
    const cleanBase64 = buffer.toString('base64');
    return {
      base64: cleanBase64,
      buffer,
      mime,
      dataUrl: `data:${mime};base64,${cleanBase64}`,
    };
  }

  return {
    base64,
    buffer,
    mime,
    dataUrl: `data:${mime};base64,${base64}`,
  };
}

/**
 * Arregla al vuelo un data URL guardado (prefijo doble o mime equivocado)
 * sin decodificar toda la imagen: solo mira los primeros bytes.
 */
export function cleanStoredDataUrl(stored: string): string {
  const base64 = stripDataUrlPrefix(stored);
  const head = Buffer.from(base64.slice(0, 32), 'base64');
  const mime = detectImageMime(head) ?? declaredMime(stored) ?? 'image/jpeg';
  return `data:${mime};base64,${base64}`;
}

/** Miniatura JPEG (~240 px lado mayor, calidad ~60) como data URL. */
export async function makeThumbnailDataUrl(buffer: Buffer): Promise<string> {
  const thumb = await sharp(buffer, SHARP_INPUT)
    .rotate()
    .resize(THUMBNAIL_MAX_SIDE, THUMBNAIL_MAX_SIDE, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: THUMBNAIL_QUALITY })
    .toBuffer();
  return `data:image/jpeg;base64,${thumb.toString('base64')}`;
}

/** Valida `imageUrl` manual: http(s) o data:image/...;base64, */
export const IMAGE_URL_RE =
  /^(https?:\/\/[^\s]+$|data:image\/[a-z0-9.+-]+;base64,)/i;
