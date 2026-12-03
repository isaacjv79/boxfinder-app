import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
} from 'lucide-react-native';
import { useTheme, motion, ColorToken } from '../theme';
import { t } from '../i18n/es';
import { exitMs } from './motion';
import { Text } from './Text';
import { Pressable } from './Pressable';

export type ToastTone = 'neutral' | 'success' | 'warning' | 'error';
export type ToastOptions = {
  message: string;
  tone?: ToastTone;
  /** ms en pantalla. 3200 por defecto (5000 en errores o con acción). */
  duration?: number;
  /** Acción breve a la derecha (p. ej. «Deshacer»). Tocarla cierra el aviso. */
  action?: { label: string; onPress: () => void };
};
type ToastItem = Required<Omit<ToastOptions, 'action'>> &
  Pick<ToastOptions, 'action'> & { id: number };

let listener: ((next: ToastItem | null) => void) | null = null;
let seq = 0;

/**
 * Aviso breve arriba. `<ToastHost />` se monta una sola vez en la raíz.
 *   toast.show('Caja guardada')
 *   toast.show({message: 'Sin conexión', tone: 'warning'})
 *   toast.show({message: 'Devuelto', action: {label: 'Deshacer', onPress: undo}})
 */
export const toast = {
  show(options: string | ToastOptions) {
    const o = typeof options === 'string' ? { message: options } : options;
    const tone = o.tone ?? 'neutral';
    listener?.({
      id: ++seq,
      message: o.message,
      tone,
      action: o.action,
      duration: o.duration ?? (tone === 'error' || o.action ? 5000 : 3200),
    });
  },
  hide() {
    listener?.(null);
  },
};

const toneStyle: Record<ToastTone, { color: ColorToken; Icon: typeof Info }> = {
  neutral: { color: 'inkMuted', Icon: Info },
  success: { color: 'success', Icon: CircleCheck },
  warning: { color: 'warning', Icon: TriangleAlert },
  error: { color: 'danger', Icon: CircleAlert },
};

const OFFSET = -24;

export function ToastHost() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [item, setItem] = useState<ToastItem | null>(null);
  const y = useSharedValue(OFFSET);
  const opacity = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentId = useRef(0);

  const clearIfCurrent = useCallback((id: number) => {
    setItem(cur => (cur && cur.id === id ? null : cur));
  }, []);

  const animateOut = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const id = currentId.current;
    const duration = exitMs(motion.base);
    opacity.value = withTiming(0, { duration, easing: motion.easeOut });
    y.value = withTiming(
      reduced ? 0 : OFFSET,
      { duration, easing: motion.easeOut },
      finished => {
        if (finished) {
          scheduleOnRN(clearIfCurrent, id);
        }
      },
    );
  }, [opacity, y, reduced, clearIfCurrent]);

  useEffect(() => {
    listener = next => (next ? setItem(next) : animateOut());
    return () => {
      listener = null;
    };
  }, [animateOut]);

  useEffect(() => {
    if (!item) {
      return;
    }
    currentId.current = item.id;
    y.value = reduced ? 0 : OFFSET;
    opacity.value = 0;
    y.value = withTiming(0, { duration: motion.base, easing: motion.easeOut });
    opacity.value = withTiming(1, {
      duration: motion.base,
      easing: motion.easeOut,
    });
    AccessibilityInfo.announceForAccessibility(item.message);
    timer.current = setTimeout(animateOut, item.duration);
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, [item, reduced, y, opacity, animateOut]);

  // Deslizar hacia arriba descarta: por velocidad o por distancia.
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .onUpdate(e => {
          y.value = e.translationY < 0 ? e.translationY : e.translationY * 0.15;
        })
        .onEnd(e => {
          if (e.velocityY < -350 || e.translationY < -32) {
            scheduleOnRN(animateOut);
          } else {
            y.value = withSpring(0, motion.spring);
          }
        }),
    [y, animateOut],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: y.value }],
  }));

  if (!item) {
    return null;
  }
  const { color, Icon } = toneStyle[item.tone];

  const content = (
    <View
      pointerEvents="box-none"
      style={[styles.host, { top: insets.top + 8 }]}
    >
      <GestureDetector gesture={pan}>
        {/* Sombra fuera, recorte dentro: overflow:hidden se come la sombra en iOS. */}
        <Animated.View
          accessibilityRole="alert"
          accessibilityHint={t.toast.dismissHint}
          style={[
            styles.shadowWrap,
            theme.floating,
            { borderRadius: theme.radius.control },
            animatedStyle,
          ]}
        >
          <View
            style={[
              styles.toast,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.line,
                borderRadius: theme.radius.control,
              },
            ]}
          >
            <View
              style={[styles.tape, { backgroundColor: theme.colors[color] }]}
            />
            <Icon size={20} color={theme.colors[color]} strokeWidth={1.75} />
            <Text variant="label" style={styles.text} numberOfLines={3}>
              {item.message}
            </Text>
            {item.action ? (
              <Pressable
                onPress={() => {
                  item.action?.onPress();
                  animateOut();
                }}
                accessibilityRole="button"
                accessibilityLabel={item.action.label}
                hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                style={styles.action}
              >
                <Text variant="bodyStrong" color="accentText">
                  {item.action.label}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );

  // En iOS las hojas nativas (formSheet, modales) tapan la raíz: el aviso va en
  // una ventana superpuesta para verse encima de ellas.
  if (Platform.OS === 'ios') {
    return (
      <FullWindowOverlay>
        <GestureHandlerRootView
          style={StyleSheet.absoluteFill}
          pointerEvents="box-none"
        >
          {content}
        </GestureHandlerRootView>
      </FullWindowOverlay>
    );
  }
  return content;
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  shadowWrap: { alignSelf: 'stretch' },
  toast: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingLeft: 18,
    paddingRight: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tape: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  text: { flex: 1 },
  action: { minHeight: 32, justifyContent: 'center', paddingLeft: 4 },
});
