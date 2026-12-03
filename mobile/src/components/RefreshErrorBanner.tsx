import React from 'react';
import {Text, TouchableOpacity, StyleSheet} from 'react-native';

interface Props {
  /** Mensaje del error; el banner se oculta si es null/vacío. */
  error: string | null;
  /** Solo se muestra si ya hay datos en pantalla (si no, la pantalla muestra su estado vacío). */
  hasData: boolean;
  onRetry: () => void;
}

/** «No se pudo actualizar: … · Reintentar» sobre una lista con datos. */
export const RefreshErrorBanner: React.FC<Props> = ({error, hasData, onRetry}) => {
  if (!error || !hasData) {
    return null;
  }
  return (
    <TouchableOpacity style={styles.banner} onPress={onRetry} accessibilityRole="button">
      <Text style={styles.text}>No se pudo actualizar: {error} · Reintentar</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#5a1e2b',
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  text: {
    color: '#fff',
    fontSize: 13,
    textAlign: 'center',
  },
});
