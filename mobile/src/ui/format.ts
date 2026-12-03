import { describeApiError } from '../services/errors';
import { es } from '../i18n/es';

/**
 * Posición de una caja en el estante, con un único formato en toda la app:
 * fila·columna en mono (`1·A`).
 */
export function formatPosition(row: number, column: string): string {
  return `${row}·${column.toUpperCase()}`;
}

/** «A1» (como lo guarda el servidor) → «1·A». Si no encaja, se devuelve tal cual. */
export function formatLocation(location: string | null | undefined): string {
  const m = /^([A-Za-z]+)(\d+)$/.exec((location ?? '').trim());
  return m ? formatPosition(Number(m[2]), m[1]) : location ?? '';
}

/**
 * «Prefijo. Detalle» para avisos de error. Si el prefijo ya cierra con punto,
 * solo se añade un espacio (no «..»).
 */
export function joinError(prefix: string, message: string): string {
  return prefix.endsWith('.') ? `${prefix} ${message}` : `${prefix}. ${message}`;
}

/** `joinError` con el mensaje legible de un error de la API. */
export function errorText(prefix: string, error: unknown): string {
  return joinError(prefix, describeApiError(error).message);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validación de correo de la app (la misma en acceso, registro e invitaciones). */
export function isEmail(value: string): boolean {
  return EMAIL_RE.test(value);
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/** Días de calendario entre la fecha y hoy (hora local). */
export function calendarDaysAgo(date: Date, now: Date = new Date()): number {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // round: absorbe el cambio de horario de verano (23 o 25 h).
  return Math.round((today.getTime() - start.getTime()) / MS_PER_DAY);
}

/** «Hoy», «Ayer», «Hace 3 días», «Hace 2 semanas» o la fecha local. '' si no hay fecha válida. */
export function formatBorrowedDate(
  dateString: string | null,
  now: Date = new Date(),
): string {
  if (!dateString) {
    return '';
  }
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    return '';
  }
  const tb = es.people.borrowed;
  const days = calendarDaysAgo(date, now);
  if (days <= 0) return tb.today;
  if (days === 1) return tb.yesterday;
  if (days < 7) return tb.daysAgo(days);
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? tb.weekAgo : tb.weeksAgo(weeks);
  }
  return date.toLocaleDateString();
}
