// Envoltura de console: solo escribe en desarrollo (__DEV__).
// Nunca pasar aquí objetos AxiosError completos: llevan el header Bearer.
// Usa errorInfo(error) para registrar solo status/code.
import {getErrorStatus, isAxiosLikeError} from './errors';

export const logger = {
  log: (...args: unknown[]) => {
    if (__DEV__) {
      console.log(...args);
    }
  },
  warn: (...args: unknown[]) => {
    if (__DEV__) {
      console.warn(...args);
    }
  },
  error: (...args: unknown[]) => {
    if (__DEV__) {
      console.error(...args);
    }
  },
};

/** Resumen seguro de un error para registrar (sin headers ni config). */
export function errorInfo(error: unknown): {
  status?: number;
  code?: string;
  message?: string;
} {
  if (isAxiosLikeError(error)) {
    return {status: getErrorStatus(error), code: (error as any).code};
  }
  if (error instanceof Error) {
    return {message: error.message};
  }
  return {message: String(error)};
}
