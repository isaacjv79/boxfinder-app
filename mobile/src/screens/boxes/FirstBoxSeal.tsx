import React, { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useThemedStyles, Theme, motion } from '../../theme';
import { Logo, Text } from '../../ui';
import { es } from '../../i18n/es';

const tb = es.boxes;

/**
 * Momento con carácter nº 4 del contrato: la ÚNICA celebración de la app. El
 * símbolo «sella» la hoja (escala 1.06 → 1 con opacidad), sin rebote. Con
 * «Reducir movimiento» queda solo el fundido.
 */
export function FirstBoxSeal({ name }: { name: string }) {
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const veil = useSharedValue(0);
  const stamp = useSharedValue(0);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${tb.form.firstBox}: ${name}`);
    veil.value = withTiming(1, { duration: motion.fast, easing: motion.easeOut });
    stamp.value = withTiming(1, {
      duration: motion.sheet,
      easing: motion.easeOut,
    });
  }, [veil, stamp, name]);

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));
  const stampStyle = useAnimatedStyle(() => ({
    opacity: stamp.value,
    transform: [{ scale: reduced ? 1 : 1.06 - 0.06 * stamp.value }],
  }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.veil, veilStyle]}
      accessibilityViewIsModal
    >
      <View style={styles.center}>
        <Animated.View style={[styles.stamp, stampStyle]}>
          <Logo size={88} />
        </Animated.View>
        <Text variant="title" align="center">
          {tb.form.firstBox}
        </Text>
        <Text variant="body" color="inkMuted" align="center">
          {name}
        </Text>
        <Text variant="label" color="inkMuted" align="center">
          {tb.form.firstBoxSub}
        </Text>
      </View>
    </Animated.View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    veil: { backgroundColor: t.colors.surface, zIndex: 10 },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.sm,
      paddingHorizontal: t.space.screen,
    },
    stamp: { marginBottom: t.space.lg },
  });
