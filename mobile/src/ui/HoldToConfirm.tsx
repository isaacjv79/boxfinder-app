import React, { useCallback } from 'react';
import {
  Pressable as RNPressable,
  StyleSheet,
  View,
  StyleProp,
  ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { LucideIcon } from 'lucide-react-native';
import { Trash2 } from 'lucide-react-native';
import { useTheme, motion, TOUCH_MIN } from '../theme';
import { t } from '../i18n/es';
import { haptics } from './haptics';
import { Text } from './Text';

/** ms que hay que mantener presionado. */
const HOLD_MS = 1200;

export type HoldToConfirmProps = {
  label: string;
  onConfirm: () => void;
  icon?: LucideIcon;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Sustituye al `Alert` de confirmación al borrar: mantener presionado llena
 * la barra (lento); al soltar antes de tiempo se vacía en 200 ms. Con lector de
 * pantalla, la acción «activar» confirma directamente.
 */
export function HoldToConfirm({
  label,
  onConfirm,
  icon: Icon = Trash2,
  disabled = false,
  style,
}: HoldToConfirmProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const pressed = useSharedValue(0);

  const confirm = useCallback(() => {
    haptics.warning();
    onConfirm();
  }, [onConfirm]);

  const onPressIn = () => {
    haptics.light();
    pressed.value = withTiming(1, {
      duration: motion.press,
      easing: motion.easeOut,
    });
    // Lineal: el usuario lee el avance como un reloj.
    progress.value = withTiming(
      1,
      { duration: HOLD_MS, easing: Easing.linear },
      finished => {
        if (finished) {
          scheduleOnRN(confirm);
          progress.value = withTiming(0, {
            duration: motion.base,
            easing: motion.easeOut,
          });
        }
      },
    );
  };

  const onPressOut = () => {
    pressed.value = withTiming(0, {
      duration: motion.fast,
      easing: motion.easeOut,
    });
    if (progress.value < 1) {
      cancelAnimation(progress);
      progress.value = withTiming(0, { duration: 200, easing: motion.easeOut });
    }
  };

  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.value }],
  }));
  const frameStyle = useAnimatedStyle(() =>
    reduced
      ? {}
      : { transform: [{ scale: 1 - pressed.value * (1 - motion.pressScale) }] },
  );

  return (
    <Animated.View style={[frameStyle, style]}>
      <RNPressable
        disabled={disabled}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={t.holdToConfirm.hint}
        accessibilityState={{ disabled }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={e => {
          if (e.nativeEvent.actionName === 'activate') {
            confirm();
          }
        }}
        style={[
          styles.base,
          {
            borderRadius: theme.radius.control,
            borderColor: theme.colors.danger,
            backgroundColor: theme.colors.surface,
            opacity: disabled ? 0.45 : 1,
          },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.fill,
            { backgroundColor: theme.colors.danger },
            fillStyle,
          ]}
        />
        <View style={styles.row} pointerEvents="none">
          <Icon size={20} color={theme.colors.danger} strokeWidth={1.75} />
          <Text variant="bodyStrong" style={{ color: theme.colors.danger }}>
            {label}
          </Text>
        </View>
      </RNPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: Math.max(TOUCH_MIN, 52),
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  fill: { transformOrigin: 'left', opacity: 0.16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
