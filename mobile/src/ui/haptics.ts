import { trigger } from 'react-native-haptic-feedback';

const options = {
  enableVibrateFallback: false,
  ignoreAndroidSystemSettings: false,
};

/**
 * Háptica del contrato. Nunca lanza: si el equipo no la soporta, no pasa nada.
 * - light: presionar la acción principal
 * - success: QR leído, guardado
 * - warning: borrar
 * - selection: cambiar de pestaña o de chip
 */
export const haptics = {
  light: () => safe('impactLight'),
  success: () => safe('notificationSuccess'),
  warning: () => safe('notificationWarning'),
  selection: () => safe('selection'),
};

export type HapticKind = keyof typeof haptics;

function safe(kind: Parameters<typeof trigger>[0]) {
  try {
    trigger(kind, options);
  } catch {
    // Sin motor háptico: se ignora.
  }
}
