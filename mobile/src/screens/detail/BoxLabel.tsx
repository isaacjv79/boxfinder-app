import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ChevronRight, Users } from 'lucide-react-native';
import { Theme, boxColorName, useTheme, useThemedStyles } from '../../theme';
import { Pressable, Text } from '../../ui';
import { es } from '../../i18n/es';
import type { ContainerWithItems } from '../../types';

const detail = es.detail;

export type Crumb = { name: string; id: string | null };

type Props = {
  container: ContainerWithItems;
  /** Ancestros de la raíz a la caja padre (la actual no va aquí). */
  ancestors: Crumb[];
  onOpenCrumb: (id: string) => void;
  qrPending: boolean;
};

/**
 * La «etiqueta» de la caja: cinta con su color arriba, migas de la ruta y los
 * códigos en mono (fila·columna y QR).
 */
export function BoxLabel({
  container,
  ancestors,
  onOpenCrumb,
  qrPending,
}: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tape = container.color || theme.colors.kraft;
  const shortCode = container.qrCode
    ? container.qrCode.replace(/-/g, '').slice(0, 8).toUpperCase()
    : '';

  return (
    <View style={styles.card}>
      <View
        style={[styles.tape, { backgroundColor: tape }]}
        accessible
        accessibilityLabel={detail.box.colorA11y(boxColorName(container.color))}
      />
      <View style={styles.body}>
        {ancestors.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityLabel={detail.box.breadcrumbLabel}
            contentContainerStyle={styles.crumbs}
          >
            {ancestors.map((crumb, i) => (
              <View key={`${crumb.name}-${i}`} style={styles.crumbRow}>
                {crumb.id ? (
                  <Pressable
                    onPress={() => onOpenCrumb(crumb.id as string)}
                    accessibilityRole="link"
                    accessibilityLabel={detail.box.openParent(crumb.name)}
                    hitSlop={{ top: 8, bottom: 8 }}
                    style={styles.crumbHit}
                  >
                    <Text variant="label" color="accentText" numberOfLines={1}>
                      {crumb.name}
                    </Text>
                  </Pressable>
                ) : (
                  <View style={styles.crumbHit}>
                    <Text variant="label" color="inkMuted" numberOfLines={1}>
                      {crumb.name}
                    </Text>
                  </View>
                )}
                <ChevronRight
                  size={14}
                  color={theme.colors.inkFaint}
                  strokeWidth={1.75}
                />
              </View>
            ))}
            <View style={styles.crumbHit}>
              <Text
                variant="label"
                numberOfLines={1}
                accessibilityLabel={detail.box.current(container.name)}
              >
                {container.name}
              </Text>
            </View>
          </ScrollView>
        ) : null}

        <View style={styles.meta}>
          <View
            style={styles.code}
            accessible
            accessibilityLabel={detail.box.positionA11y(
              container.row,
              container.column,
            )}
          >
            <Text variant="mono">
              {detail.box.position(container.row, container.column)}
            </Text>
          </View>
          <View
            style={styles.code}
            accessible
            accessibilityLabel={
              qrPending
                ? detail.box.codePending
                : `${detail.box.codeA11y}: ${shortCode}`
            }
          >
            <Text variant="mono" color={qrPending ? 'warning' : 'inkMuted'}>
              {qrPending ? detail.box.codePending : detail.box.code(shortCode)}
            </Text>
          </View>
          {container.teamName ? (
            <View style={styles.tag}>
              <Users
                size={14}
                color={theme.colors.inkMuted}
                strokeWidth={1.75}
              />
              <Text variant="caption" color="inkMuted" numberOfLines={1}>
                {detail.box.team(container.teamName)}
              </Text>
            </View>
          ) : null}
        </View>

        {container.description ? (
          <Text variant="body" color="inkMuted">
            {container.description}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderColor: t.colors.line,
      borderWidth: 1,
      borderRadius: t.radius.card,
      overflow: 'hidden',
    },
    tape: { height: 10 },
    body: { padding: t.space.lg, gap: t.space.md },
    crumbs: { alignItems: 'center' },
    crumbRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    crumbHit: {
      minHeight: 28,
      justifyContent: 'center',
      paddingHorizontal: 2,
      maxWidth: 180,
    },
    meta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: t.space.sm,
    },
    code: {
      paddingHorizontal: t.space.sm,
      paddingVertical: t.space.xs,
      borderRadius: t.radius.chip,
      backgroundColor: t.colors.surfaceSunken,
    },
    tag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.xs,
      maxWidth: '100%',
    },
  });
