import React, { useEffect } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { getTheme, motion } from '../../theme';
import { exitMs } from '../../ui';

/** El visor es siempre oscuro: tokens del tema oscuro, sea cual sea el sistema. */
const dark = getTheme('dark');

const FRAME_SIZE = 248;
const CORNER = 44;
const STROKE = 4;
/** Cuánto se cierra cada esquina hacia el centro al leer el código. */
const CLOSE = 30;

type Corner = 'tl' | 'tr' | 'bl' | 'br';
const CORNERS: Corner[] = ['tl', 'tr', 'bl', 'br'];

/**
 * Marco del visor: cuatro esquinas que, al detectar un código, se cierran
 * sobre él con muelle y pasan de tinta a precinto. Solo transform/opacity.
 * Con «Reducir movimiento» no se desplazan: solo cambian de color (fundido).
 */
export function ScanFrame({
  locked,
  reduced,
}: {
  locked: boolean;
  reduced: boolean;
}) {
  const closed = useSharedValue(0);
  const tint = useSharedValue(0);

  useEffect(() => {
    if (locked) {
      closed.value = reduced ? 0 : withSpring(1, motion.spring);
      tint.value = withTiming(1, {
        duration: motion.fast,
        easing: motion.easeOut,
      });
    } else {
      // Salida más rápida que la entrada.
      const duration = exitMs(motion.base);
      closed.value = withTiming(0, { duration, easing: motion.easeOut });
      tint.value = withTiming(0, { duration, easing: motion.easeOut });
    }
  }, [locked, reduced, closed, tint]);

  return (
    <View
      style={styles.frame}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {CORNERS.map(c => (
        <CornerMark key={c} corner={c} closed={closed} tint={tint} />
      ))}
    </View>
  );
}

function CornerMark({
  corner,
  closed,
  tint,
}: {
  corner: Corner;
  closed: SharedValue<number>;
  tint: SharedValue<number>;
}) {
  const dx = corner === 'tl' || corner === 'bl' ? 1 : -1;
  const dy = corner === 'tl' || corner === 'tr' ? 1 : -1;

  const moveStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: closed.value * CLOSE * dx },
      { translateY: closed.value * CLOSE * dy },
    ],
  }));
  const accentStyle = useAnimatedStyle(() => ({ opacity: tint.value }));

  return (
    <Animated.View style={[styles.corner, placement[corner], moveStyle]}>
      <View style={[StyleSheet.absoluteFill, shape[corner], styles.ink]} />
      <Animated.View
        style={[StyleSheet.absoluteFill, shape[corner], styles.accent, accentStyle]}
      />
    </Animated.View>
  );
}

const placement: Record<Corner, ViewStyle> = {
  tl: { top: 0, left: 0 },
  tr: { top: 0, right: 0 },
  bl: { bottom: 0, left: 0 },
  br: { bottom: 0, right: 0 },
};

const shape: Record<Corner, ViewStyle> = {
  tl: {
    borderTopWidth: STROKE,
    borderLeftWidth: STROKE,
    borderTopLeftRadius: dark.radius.card,
  },
  tr: {
    borderTopWidth: STROKE,
    borderRightWidth: STROKE,
    borderTopRightRadius: dark.radius.card,
  },
  bl: {
    borderBottomWidth: STROKE,
    borderLeftWidth: STROKE,
    borderBottomLeftRadius: dark.radius.card,
  },
  br: {
    borderBottomWidth: STROKE,
    borderRightWidth: STROKE,
    borderBottomRightRadius: dark.radius.card,
  },
};

const styles = StyleSheet.create({
  frame: { width: FRAME_SIZE, height: FRAME_SIZE },
  corner: { position: 'absolute', width: CORNER, height: CORNER },
  ink: { borderColor: dark.colors.ink },
  accent: { borderColor: dark.colors.accent },
});
