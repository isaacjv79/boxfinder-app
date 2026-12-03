import {
  EntryExitAnimationFunction,
  LinearTransition,
  useReducedMotion,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { motion } from '../theme';

/**
 * Entrada escalonada para la PRIMERA carga de una pantalla (nunca al volver ni
 * al refrescar). Desde 8 pt abajo + opacidad 0; 40 ms entre elementos, máx. 8.
 * Con «Reducir movimiento» se queda el fundido y se quita el desplazamiento.
 * En pantallas, usa `useStagger`; esta función es la pieza base.
 */
export function enterStagger(
  index: number,
  reduced: boolean,
): EntryExitAnimationFunction {
  const delay = Math.min(index, motion.staggerMax - 1) * motion.stagger;
  const offset = reduced ? 0 : 8;
  const easing = motion.easeOut;
  const duration = motion.base;
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: offset }] },
      animations: {
        opacity: withDelay(delay, withTiming(1, { duration, easing })),
        transform: [
          { translateY: withDelay(delay, withTiming(0, { duration, easing })) },
        ],
      },
    };
  };
}

export type StaggerOptions = {
  /**
   * Si se anima. Con un ref se lee en cada llamada a `enter` (las listas
   * virtualizadas pintan tandas más tarde y deben ver el valor de ese momento).
   */
  active?: boolean | { readonly current: boolean };
  /** Índices desde `cap` en adelante no animan (p. ej. 8 = solo los 8 primeros). */
  cap?: number;
};

/**
 * Escalonado de una pantalla: lee «Reducir movimiento» por dentro.
 *   const enter = useStagger({ active: firstLoadRef, cap: 8 });
 *   <Animated.View entering={enter()}>      // contador propio (0, 1, 2…)
 *   <Animated.View entering={enter(i + 3)}> // índice explícito
 * El contador vuelve a 0 en cada render; un elemento sin animar no lo avanza.
 */
export function useStagger({ active = true, cap }: StaggerOptions = {}) {
  const reduced = useReducedMotion();
  let next = 0;
  return (index?: number): EntryExitAnimationFunction | undefined => {
    const on = typeof active === 'boolean' ? active : active.current;
    const i = index ?? next;
    if (!on || (cap !== undefined && i >= cap)) {
      return undefined;
    }
    if (index === undefined) {
      next++;
    }
    return enterStagger(i, reduced);
  };
}

/** Duración de salida: más rápida que la entrada (`motion.exitFactor`). */
export function exitMs(base: number): number {
  'worklet';
  return Math.round(base * motion.exitFactor);
}

/** Transición de layout estándar para filas que entran/salen; nada con «Reducir movimiento». */
export function layoutTransition(reduced: boolean) {
  return reduced
    ? undefined
    : LinearTransition.duration(motion.base).easing(motion.easeInOut);
}
