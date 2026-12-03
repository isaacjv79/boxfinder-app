import React, {
  createContext,
  memo,
  useCallback,
  useContext,
  useMemo,
  useRef,
} from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  Extrapolation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { CornerDownRight, Layers, Pencil, Trash2, Users } from 'lucide-react-native';
import type { Container } from '../../types';
import { boxColorName, motion, useTheme, useThemedStyles, Theme } from '../../theme';
import { Card, Pressable, Text } from '../../ui';
import { es } from '../../i18n/es';

const tb = es.boxes;

/** Ancho de cada acción revelada al deslizar. */
const ACTION_W = 76;
const OPEN_X = -ACTION_W * 2;
/** Velocidad (pt/s) a partir de la cual el gesto decide por inercia. */
const FLING = 500;

// ---------- Grupo: solo una tarjeta abierta a la vez ----------

type Closer = () => void;
type SwipeGroupApi = {
  onOpen: (close: Closer) => void;
  onClose: (close: Closer) => void;
  closeAll: () => void;
};

const SwipeGroupContext = createContext<SwipeGroupApi | null>(null);

/** Lo usa la lista: al abrir una tarjeta se cierra la anterior; `closeAll` al desplazar. */
export function useSwipeGroup(): SwipeGroupApi {
  const current = useRef<Closer | null>(null);
  return useRef<SwipeGroupApi>({
    onOpen: close => {
      if (current.current && current.current !== close) {
        current.current();
      }
      current.current = close;
    },
    onClose: close => {
      if (current.current === close) {
        current.current = null;
      }
    },
    closeAll: () => {
      current.current?.();
      current.current = null;
    },
  }).current;
}

export const SwipeGroupProvider = SwipeGroupContext.Provider;

// ---------- Tarjeta ----------

type Props = {
  container: Container;
  hasChildren: boolean;
  onOpen: (c: Container) => void;
  onEdit: (c: Container) => void;
  onDelete: (c: Container) => void;
};

/**
 * Tarjeta de caja: cinta de color, nombre, `fila·columna` en mono y nº de
 * artículos. Deslizar a la izquierda revela Editar / Borrar (muelle,
 * descarte por velocidad, fricción pasado el límite). Alternativa accesible:
 * acciones de accesibilidad «Editar» y «Borrar» en la propia tarjeta.
 */
function BoxCardBase({
  container: c,
  hasChildren,
  onOpen,
  onEdit,
  onDelete,
}: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const group = useContext(SwipeGroupContext);
  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const isOpen = useRef(false);

  const settle = useCallback(
    (to: number, velocity = 0) => {
      'worklet';
      x.value = reduced
        ? withTiming(to, { duration: motion.fast, easing: motion.easeOut })
        : withSpring(to, { ...motion.spring, velocity });
    },
    [x, reduced],
  );

  const close = useCallback(() => {
    isOpen.current = false;
    settle(0);
  }, [settle]);

  const markOpen = useCallback(
    (open: boolean) => {
      isOpen.current = open;
      if (open) {
        group?.onOpen(close);
      } else {
        group?.onClose(close);
      }
    },
    [group, close],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        // Solo horizontal: el desplazamiento vertical de la lista manda.
        .activeOffsetX([-12, 12])
        .failOffsetY([-10, 10])
        .onBegin(() => {
          start.value = x.value;
        })
        .onUpdate(e => {
          const raw = start.value + e.translationX;
          if (raw > 0) {
            // Hacia la derecha no hay nada: resistencia fuerte.
            x.value = raw * 0.15;
          } else if (raw < OPEN_X) {
            // Pasado el límite: fricción (un cuarto del recorrido).
            x.value = OPEN_X + (raw - OPEN_X) * 0.25;
          } else {
            x.value = raw;
          }
        })
        .onEnd(e => {
          // Decide por velocidad primero; si no, por la mitad del recorrido.
          let open: boolean;
          if (e.velocityX < -FLING) {
            open = true;
          } else if (e.velocityX > FLING) {
            open = false;
          } else {
            open = x.value < OPEN_X / 2;
          }
          settle(open ? OPEN_X : 0, e.velocityX);
          scheduleOnRN(markOpen, open);
        }),
    [start, x, settle, markOpen],
  );

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));
  const actionsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, -24, OPEN_X], [0, 0.6, 1], Extrapolation.CLAMP),
  }));

  const handlePress = () => {
    if (isOpen.current) {
      markOpen(false);
      close();
      return;
    }
    group?.closeAll();
    onOpen(c);
  };

  const run = (fn: (c: Container) => void) => () => {
    markOpen(false);
    close();
    fn(c);
  };

  const colorName = boxColorName(c.color);

  return (
    <View style={styles.wrap}>
      {/* Acciones detrás de la tarjeta. Ocultas al lector: las ofrece la tarjeta. */}
      <Animated.View
        style={[styles.actions, actionsStyle]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Pressable
          onPress={run(onEdit)}
          style={[styles.action, styles.edit]}
          accessible={false}
        >
          <Pencil size={22} color={theme.colors.ink} strokeWidth={1.75} />
          <Text variant="caption">{tb.edit}</Text>
        </Pressable>
        <Pressable
          onPress={run(onDelete)}
          haptic="warning"
          style={[styles.action, styles.delete]}
          accessible={false}
        >
          <Trash2 size={22} color={theme.colors.onDanger} strokeWidth={1.75} />
          <Text variant="caption" style={styles.deleteText}>
            {tb.delete}
          </Text>
        </Pressable>
      </Animated.View>

      <GestureDetector gesture={pan}>
        <Animated.View style={cardStyle}>
          <Card
            tapeColor={c.color ?? theme.colors.line}
            onPress={handlePress}
            accessibilityLabel={[
              tb.cardA11y(c.name, colorName, c.row, c.column, c.itemCount),
              c.parentName ? tb.insideOf(c.parentName) : null,
              hasChildren ? tb.hasChildren : null,
              c.teamName ? tb.shared(c.teamName) : null,
            ]
              .filter(Boolean)
              .join('. ')}
            accessibilityHint={tb.cardHint}
            accessibilityActions={[
              { name: 'edit', label: tb.edit },
              { name: 'delete', label: tb.delete },
            ]}
            onAccessibilityAction={e => {
              if (e.nativeEvent.actionName === 'edit') {
                onEdit(c);
              } else if (e.nativeEvent.actionName === 'delete') {
                onDelete(c);
              }
            }}
            style={styles.card}
          >
            <View style={styles.top}>
              <Text variant="bodyStrong" numberOfLines={2} style={styles.name}>
                {c.name}
              </Text>
              <Text variant="mono" color="inkMuted">
                {tb.position(c.row, c.column)}
              </Text>
            </View>
            {c.parentName ? (
              <View style={styles.meta}>
                <CornerDownRight
                  size={14}
                  color={theme.colors.inkMuted}
                  strokeWidth={1.75}
                />
                <Text variant="caption" color="inkMuted" numberOfLines={1}>
                  {tb.insideOf(c.parentName)}
                </Text>
              </View>
            ) : c.description ? (
              <Text variant="caption" color="inkMuted" numberOfLines={1}>
                {c.description}
              </Text>
            ) : null}
            <View style={styles.bottom}>
              <Text variant="mono" color="inkMuted">
                {tb.items(c.itemCount)}
              </Text>
              <View style={styles.badges}>
                {hasChildren ? (
                  <Layers
                    size={16}
                    color={theme.colors.inkMuted}
                    strokeWidth={1.75}
                  />
                ) : null}
                {c.teamName ? (
                  <Users
                    size={16}
                    color={theme.colors.inkMuted}
                    strokeWidth={1.75}
                  />
                ) : null}
              </View>
            </View>
          </Card>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/** Memo: la lista re-renderiza al refrescar; una tarjeta sin cambios no. */
export const BoxCard = memo(BoxCardBase);

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { marginBottom: t.space.sm },
    card: { backgroundColor: t.colors.surface },
    actions: {
      ...StyleSheet.absoluteFillObject,
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: t.space.xs,
    },
    action: {
      width: ACTION_W - t.space.xs,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.xs,
      borderRadius: t.radius.card,
    },
    edit: {
      backgroundColor: t.colors.surfaceSunken,
      borderWidth: 1,
      borderColor: t.colors.line,
    },
    delete: { backgroundColor: t.colors.danger },
    deleteText: { color: t.colors.onDanger },
    top: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md },
    name: { flex: 1 },
    meta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.xs,
      marginTop: t.space.xs,
    },
    bottom: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: t.space.md,
    },
    badges: { flexDirection: 'row', gap: t.space.sm },
  });
