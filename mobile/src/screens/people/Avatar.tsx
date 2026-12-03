import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Theme, useThemedStyles } from '../../theme';
import { Text } from '../../ui';

type Props = {
  name: string | null | undefined;
  size?: number;
  accessibilityLabel?: string;
};

/** Inicial en un círculo con borde. Sin foto. */
export function Avatar({ name, size = 56, accessibilityLabel }: Props) {
  const styles = useThemedStyles(makeStyles);
  const letter = (name?.trim() || '?').charAt(0).toUpperCase();
  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <Text variant={size >= 52 ? 'title' : 'bodyStrong'}>{letter}</Text>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    circle: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.line,
      backgroundColor: theme.colors.surface,
    },
  });
