// Traducción de errores de la API a mensajes listos para mostrar.
// No importa axios: detecta AxiosError por `isAxiosError` (sirve en pruebas).

export type ApiErrorKind =
  | 'auth'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'validation'
  | 'rateLimit'
  | 'network'
  | 'timeout'
  | 'server'
  | 'unknown';

export interface ApiErrorInfo {
  kind: ApiErrorKind;
  status?: number;
  message: string;
}

const DEFAULT_MESSAGES: Record<ApiErrorKind, string> = {
  auth: 'Tu sesión expiró. Inicia sesión de nuevo.',
  forbidden: 'No tienes acceso a este contenido.',
  notFound: 'No se encontró lo que buscas.',
  conflict: 'Ese dato ya está en uso.',
  validation: 'Revisa los datos e inténtalo de nuevo.',
  rateLimit: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
  network: 'Sin conexión. Revisa tu internet.',
  timeout: 'El servidor tardó demasiado en responder. Inténtalo de nuevo.',
  server: 'Error del servidor. Inténtalo más tarde.',
  unknown: 'Ocurrió un error inesperado.',
};

// El backend responde en español; solo quedan en inglés los mensajes por
// defecto del framework (guard de JWT, throttler, errores no controlados).
const KNOWN_MESSAGES: Record<string, string> = {
  unauthorized: DEFAULT_MESSAGES.auth,
  forbidden: DEFAULT_MESSAGES.forbidden,
  'not found': DEFAULT_MESSAGES.notFound,
  'too many requests': DEFAULT_MESSAGES.rateLimit,
  'throttlerexception: too many requests': DEFAULT_MESSAGES.rateLimit,
  'internal server error': DEFAULT_MESSAGES.server,
};

function translate(message: string): string {
  const key = message.trim().replace(/\.$/, '').toLowerCase();
  return KNOWN_MESSAGES[key] ?? message.trim();
}

/** Extrae un mensaje legible del cuerpo `{statusCode, message, error}`. */
function backendMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') {
    return null;
  }
  const raw = (data as any).message;
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return translate(raw);
  }
  if (Array.isArray(raw)) {
    const parts = raw
      .filter((m: unknown) => typeof m === 'string' && m.trim().length > 0)
      .map((m: string) => translate(m));
    if (parts.length > 0) {
      return parts.join('\n');
    }
  }
  return null;
}

function kindForStatus(status: number): ApiErrorKind {
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'validation';
  if (status === 429) return 'rateLimit';
  if (status === 408) return 'timeout';
  if (status >= 500) return 'server';
  return 'unknown';
}

export function isAxiosLikeError(error: unknown): boolean {
  return !!error && typeof error === 'object' && (error as any).isAxiosError === true;
}

/** Timeout del cliente (axios) o del servidor (408). */
export function isTimeoutError(error: unknown): boolean {
  if (!isAxiosLikeError(error)) {
    return false;
  }
  const e = error as any;
  if (e.response) {
    return e.response.status === 408;
  }
  return (
    e.code === 'ECONNABORTED' ||
    e.code === 'ETIMEDOUT' ||
    (typeof e.message === 'string' && e.message.toLowerCase().includes('timeout'))
  );
}

/** Sin respuesta del servidor y no es timeout: sin conexión real. */
export function isOfflineError(error: unknown): boolean {
  if (!isAxiosLikeError(error)) {
    return false;
  }
  const e = error as any;
  return !e.response && !isTimeoutError(error);
}

/** Fallo pasajero (sin red o timeout): justifica usar la caché o encolar PUT/DELETE. */
export function isTransientError(error: unknown): boolean {
  return isOfflineError(error) || isTimeoutError(error);
}

export function getErrorStatus(error: unknown): number | undefined {
  if (!isAxiosLikeError(error)) {
    return undefined;
  }
  const status = (error as any).response?.status;
  return typeof status === 'number' ? status : undefined;
}

export function describeApiError(error: unknown): ApiErrorInfo {
  if (isAxiosLikeError(error)) {
    const e = error as any;
    if (!e.response) {
      const kind: ApiErrorKind = isTimeoutError(error) ? 'timeout' : 'network';
      return {kind, message: DEFAULT_MESSAGES[kind]};
    }
    const status: number = e.response.status;
    const kind = kindForStatus(status);
    // En 5xx el texto del servidor no ayuda al usuario.
    const fromBackend = kind === 'server' ? null : backendMessage(e.response.data);
    return {kind, status, message: fromBackend ?? DEFAULT_MESSAGES[kind]};
  }
  if (error instanceof Error && error.message) {
    return {kind: 'unknown', message: error.message};
  }
  return {kind: 'unknown', message: DEFAULT_MESSAGES.unknown};
}
