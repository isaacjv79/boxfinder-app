// Igual que backend/src/common/qr.util.ts: el servidor y la caché sin conexión
// deben entender el mismo código.
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function clean(raw: string): string {
  return decodeSafe(raw ?? '').trim().toLowerCase();
}

/** UUID de la etiqueta (el QR puede traer una URL u otro texto), o null. */
export function extractQrUuid(raw: string): string | null {
  return clean(raw).match(UUID_RE)?.[0] ?? null;
}

/** trim + minúsculas y, si hay un UUID dentro, solo el UUID. */
export function normalizeQrCode(raw: string): string {
  return extractQrUuid(raw) ?? clean(raw);
}
