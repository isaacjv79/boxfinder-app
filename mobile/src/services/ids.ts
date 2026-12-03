// Ids temporales para entidades creadas sin conexión.
export const TEMP_PREFIX = 'temp-';

export function isTempId(id: string | null | undefined): boolean {
  return typeof id === 'string' && id.startsWith(TEMP_PREFIX);
}

/** `<timestamp>-<9 caracteres base36>`: único en la práctica dentro del teléfono. */
export function randomSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

export function generateTempId(): string {
  return `${TEMP_PREFIX}${randomSuffix()}`;
}
