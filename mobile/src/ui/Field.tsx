import React, { forwardRef, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { CircleAlert, Eye, EyeOff } from 'lucide-react-native';
import { useTheme, MAX_FONT_SCALE } from '../theme';
import { t } from '../i18n/es';
import { Text } from './Text';
import { IconButton } from './IconButton';

export type FieldProps = Omit<TextInputProps, 'style'> & {
  /** Etiqueta siempre visible (no se usa el placeholder como etiqueta). */
  label: string;
  /** Error en línea; también pinta el borde de peligro. */
  error?: string | null;
  /** Ayuda bajo el campo cuando no hay error. */
  hint?: string;
  /** Contraseña: oculta el texto y añade el botón mostrar/ocultar. */
  secure?: boolean;
  /** Código en monoespaciada (etiquetas QR, fila/columna). */
  mono?: boolean;
  style?: StyleProp<ViewStyle>;
};

export const Field = forwardRef<TextInput, FieldProps>(function Field(
  {
    label,
    error,
    hint,
    secure = false,
    mono = false,
    style,
    onFocus,
    onBlur,
    editable = true,
    ...rest
  },
  ref,
) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const { colors } = theme;

  const borderColor = error
    ? colors.danger
    : focused
    ? colors.ink
    : colors.line;

  return (
    <View style={[styles.wrap, style]}>
      <Text variant="label" color="ink" nativeID={`${label}-label`}>
        {label}
      </Text>
      <View
        style={[
          styles.box,
          {
            backgroundColor: colors.surfaceSunken,
            borderColor,
            borderRadius: theme.radius.control,
            // El foco engrosa el borde sin mover el contenido.
            borderWidth: focused || error ? 1.5 : 1,
            opacity: editable ? 1 : 0.6,
          },
        ]}
      >
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          accessibilityLabelledBy={`${label}-label`}
          placeholderTextColor={colors.inkFaint}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          secureTextEntry={secure && hidden}
          editable={editable}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            mono ? theme.type.mono : theme.type.body,
            { color: colors.ink },
            mono && styles.monoInput,
          ]}
          {...rest}
        />
        {secure ? (
          <IconButton
            icon={hidden ? Eye : EyeOff}
            accessibilityLabel={
              hidden ? t.field.showPassword : t.field.hidePassword
            }
            onPress={() => setHidden(h => !h)}
            color="inkMuted"
            iconSize={20}
          />
        ) : null}
      </View>
      {error ? (
        <View style={styles.message} accessibilityLiveRegion="polite">
          <CircleAlert size={16} color={colors.danger} strokeWidth={1.75} />
          <Text
            variant="caption"
            style={[styles.messageText, { color: colors.danger }]}
          >
            {error}
          </Text>
        </View>
      ) : hint ? (
        <Text variant="caption" color="inkMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  box: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 4,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingRight: 10,
  },
  monoInput: { fontSize: 16, lineHeight: 20 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  messageText: { flex: 1 },
});
