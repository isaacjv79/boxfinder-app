import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Modal,
  Pressable as RNPressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useAnimatedKeyboard,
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
import { X } from 'lucide-react-native';
import { exitMs } from './motion';
import { useTheme, motion } from '../theme';
import { t } from '../i18n/es';
import { Text } from './Text';
import { IconButton } from './IconButton';

export type SheetProps = {
  visible: boolean;
  /** Se llama al pedir cierre (velo, gesto, botón o «atrás»). El padre pone `visible=false`. */
  onClose: () => void;
  title?: string;
  /** Error en línea (en Android los avisos quedan detrás de la hoja). */
  error?: string;
  children: React.ReactNode;
};

/**
 * Hoja inferior ligera para detalle en la misma pantalla (estado de
 * sincronización, resultado de escaneo, formularios cortos). Esquiva el
 * teclado sola: no hace falta compensarlo en el contenido. Para formularios
 * completos usa una ruta con `presentation: 'formSheet'` (detents nativos).
 */
export function Sheet({
  visible,
  onClose,
  title,
  error,
  children,
}: SheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const panelHeight = useRef(0);
  const waitingLayout = useRef(false);
  const y = useSharedValue(windowHeight);
  // Teclado: la hoja sube con él en el hilo de UI (mismo ritmo que el sistema).
  const keyboard = useAnimatedKeyboard();
  const bottomPad = Math.max(insets.bottom, theme.space.lg) + theme.space.sm;
  const backdrop = useSharedValue(0);
  // Copia de `panelHeight` para el hilo de UI: un worklet no ve cambios de un ref.
  const panelH = useSharedValue(0);

  const unmount = useCallback(() => setMounted(false), []);

  // Si el padre ignora el cierre (operación en curso), la hoja vuelve a su sitio.
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dragClose = useCallback(() => {
    onCloseRef.current();
    // Tras el render del padre: si sigue visible, devolver la hoja a su sitio.
    setTimeout(() => {
      if (visibleRef.current) {
        y.value = withSpring(0, motion.spring);
      }
    }, 0);
  }, [y]);

  const enter = useCallback(() => {
    y.value = reduced ? 0 : panelHeight.current;
    backdrop.value = 0;
    y.value = withTiming(0, {
      duration: motion.sheet,
      easing: motion.easeDrawer,
    });
    backdrop.value = withTiming(1, {
      duration: motion.sheet,
      easing: motion.easeOut,
    });
  }, [y, backdrop, reduced]);

  const exit = useCallback(() => {
    const duration = exitMs(motion.sheet);
    backdrop.value = withTiming(0, { duration, easing: motion.easeOut });
    y.value = withTiming(
      reduced ? 0 : panelHeight.current || windowHeight,
      { duration, easing: motion.easeDrawer },
      finished => {
        if (finished) {
          scheduleOnRN(unmount);
        }
      },
    );
  }, [y, backdrop, reduced, windowHeight, unmount]);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      if (panelHeight.current > 0) {
        enter();
      } else {
        waitingLayout.current = true;
      }
    } else if (mounted) {
      exit();
    }
    // `mounted` no dispara: solo reacciona a `visible`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const onPanelLayout = (e: LayoutChangeEvent) => {
    panelHeight.current = e.nativeEvent.layout.height;
    panelH.value = e.nativeEvent.layout.height;
    if (waitingLayout.current) {
      waitingLayout.current = false;
      enter();
    }
  };

  // Arrastrar hacia abajo cierra por velocidad o por distancia (30 %).
  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate(e => {
      y.value = e.translationY > 0 ? e.translationY : e.translationY * 0.1;
    })
    .onEnd(e => {
      if (e.velocityY > 600 || e.translationY > (panelH.value || windowHeight) * 0.3) {
        scheduleOnRN(dragClose);
      } else {
        y.value = withSpring(0, motion.spring);
      }
    });

  const panelStyle = useAnimatedStyle(() => ({
    // Con teclado, el margen inferior de la zona segura sobra: queda `lg` libre.
    transform: [
      {
        translateY:
          y.value -
          Math.max(0, keyboard.height.value - (bottomPad - theme.space.lg)),
      },
    ],
    opacity: reduced ? backdrop.value : 1,
  }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));

  if (!mounted) {
    return null;
  }

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: theme.colors.scrim },
            backdropStyle,
          ]}
        >
          <RNPressable
            style={styles.fill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t.common.close}
          />
        </Animated.View>
        <GestureDetector gesture={pan}>
          <Animated.View
            onLayout={onPanelLayout}
            accessibilityViewIsModal
            style={[
              styles.panel,
              theme.floating,
              {
                backgroundColor: theme.colors.surface,
                borderTopLeftRadius: theme.radius.sheet,
                borderTopRightRadius: theme.radius.sheet,
                paddingBottom: bottomPad,
                maxHeight: windowHeight * 0.9,
              },
              panelStyle,
            ]}
          >
            <View
              style={[styles.grabber, { backgroundColor: theme.colors.line }]}
            />
            <View style={styles.header}>
              <Text variant="heading" style={styles.title} numberOfLines={2}>
                {title ?? ''}
              </Text>
              <IconButton
                icon={X}
                accessibilityLabel={t.common.close}
                onPress={onClose}
                variant="tonal"
                iconSize={20}
              />
            </View>
            <View style={styles.body}>
              {children}
              {error ? (
                <Text
                  color="danger"
                  style={styles.error}
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                >
                  {error}
                </Text>
              ) : null}
            </View>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 8,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 20,
    paddingRight: 12,
    gap: 12,
    minHeight: 52,
  },
  title: { flex: 1 },
  body: { paddingHorizontal: 20, paddingTop: 4 },
  error: { paddingTop: 12 },
});
