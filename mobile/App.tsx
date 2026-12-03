import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ToastHost } from './src/ui';
import { demoMode } from './src/dev/demoMode';

function App() {
  // Modo demostración (solo desarrollo): la red en memoria se instala antes de
  // que RootNavigator lea la sesión. En producción `enabled` es siempre false.
  const [ready, setReady] = useState(!demoMode.enabled);
  useEffect(() => {
    if (demoMode.enabled) {
      demoMode.install().finally(() => setReady(true));
    }
  }, []);

  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        {ready ? <RootNavigator /> : null}
        <ToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

export default App;
