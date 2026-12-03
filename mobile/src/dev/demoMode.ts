/**
 * Modo demostración — versión APAGADA (la que se compila siempre).
 *
 * Solo en desarrollo, `metro.config.js` sustituye este módulo por
 * `demo/demoMode.on.ts` cuando se cumplen las dos condiciones:
 *   1. existe `mobile/demo.local.json` (no versionado) con `"enabled": true`, y
 *   2. el bundle se genera con el servidor de Metro (`npm start`, builds Debug)
 *      o para el SIMULADOR (`PLATFORM_NAME=iphonesimulator` en el build de Xcode).
 * Un archivo para App Store (iphoneos) o Android siempre recibe esta versión,
 * así que el código y los datos de ejemplo ni siquiera entran en el bundle.
 */
import type {InitialState} from '@react-navigation/native';

export type DemoMode = {
  enabled: boolean;
  /** Prepara sesión simulada y red en memoria. Se espera antes de montar la app. */
  install: () => Promise<void>;
  /** Ruta inicial para capturar pantallas profundas. */
  initialState?: InitialState;
};

export const demoMode: DemoMode = {
  enabled: false,
  install: async () => {},
};
