import React, { useCallback } from 'react';
import {
  Pressable as RNPressable,
  PressableProps as RNPressableProps,
  GestureResponderEvent,
  StyleProp,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { motion } from '../theme';
import { haptics, HapticKind } from './haptics';

const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);

export type PressableProps = Omit<RNPressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Háptica al presionar (no al soltar). */
  haptic?: HapticKind;
  /** Escala al presionar. 0.97 por defecto; 1 para desactivar. */
  pressScale?: number;
};

/**
 * Base de todo lo pulsable: encoge a 0.97 en el hilo de UI. Con «Reducir
 * movimiento» no escala: atenúa la opacidad.
 */
export function Pressable({
  style,
  haptic,
  pressScale = motion.pressScale,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableProps) {
  const reduced = useReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => {
    if (reduced) {
      return { opacity: 1 - pressed.value * 0.3 };
    }
    return { transform: [{ scale: 1 - pressed.value * (1 - pressScale) }] };
  });

  const handleIn = useCallback(
    (e: GestureResponderEvent) => {
      pressed.value = withTiming(1, {
        duration: motion.press,
        easing: motion.easeOut,
      });
      if (haptic) {
        haptics[haptic]();
      }
      onPressIn?.(e);
    },
    [pressed, haptic, onPressIn],
  );

  const handleOut = useCallback(
    (e: GestureResponderEvent) => {
      pressed.value = withTiming(0, {
        duration: motion.fast,
        easing: motion.easeOut,
      });
      onPressOut?.(e);
    },
    [pressed, onPressOut],
  );

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={handleIn}
      onPressOut={handleOut}
      style={[style, animatedStyle]}
      {...rest}
    />
  );
}
