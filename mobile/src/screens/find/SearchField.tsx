import React, { forwardRef } from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { MAX_FONT_SCALE, Theme, useTheme, useThemedStyles } from '../../theme';
import { IconButton } from '../../ui';
import { es } from '../../i18n/es';

const find = es.find;

type Props = Omit<TextInputProps, 'style'> & {
  value: string;
  onClear: () => void;
};

/**
 * Campo de búsqueda: lupa, texto y botón limpiar. Sin animación al teclear.
 * `Field` del kit lleva etiqueta visible; aquí la cabecera «Buscar» ya la da,
 * y la etiqueta va al lector de pantalla.
 */
export const SearchField = forwardRef<TextInput, Props>(function SearchField(
  { value, onClear, ...rest },
  ref,
) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.box}>
      <Search size={20} color={theme.colors.inkMuted} strokeWidth={1.75} />
      <TextInput
        ref={ref}
        value={value}
        accessibilityLabel={find.search.fieldLabel}
        placeholder={find.search.placeholder}
        placeholderTextColor={theme.colors.inkFaint}
        selectionColor={theme.colors.accent}
        cursorColor={theme.colors.accent}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="never"
        style={[styles.input, theme.type.body, { color: theme.colors.ink }]}
        {...rest}
      />
      {value.length > 0 ? (
        <IconButton
          icon={X}
          accessibilityLabel={find.search.clear}
          onPress={onClear}
          color="inkMuted"
          iconSize={20}
        />
      ) : null}
    </View>
  );
});

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    box: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      paddingLeft: 14,
      paddingRight: t.space.xs,
      borderWidth: 1,
      borderColor: t.colors.line,
      borderRadius: t.radius.control,
      backgroundColor: t.colors.surfaceSunken,
    },
    input: { flex: 1, paddingVertical: 14 },
  });
