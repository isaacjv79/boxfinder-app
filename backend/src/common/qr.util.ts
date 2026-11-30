const UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export const UUID_EXACT_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Normaliza lo que leyó el escáner: trim, minúsculas y, si el texto trae más
 * cosas (una URL, espacios, prefijos), extrae el primer UUID.
 */
export function normalizeQrCode(raw: string): string {
  const value = decodeSafe(raw ?? '').trim().toLowerCase();
  const match = value.match(UUID_RE);
  return match ? match[0].toLowerCase() : value;
}

export function isUuid(value: string): boolean {
  return UUID_EXACT_RE.test(value);
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
