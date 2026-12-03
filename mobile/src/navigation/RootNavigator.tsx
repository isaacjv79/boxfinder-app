import React, { useEffect, useMemo } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  Theme as NavTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  LoginScreen,
  RegisterScreen,
  ContainerDetailScreen,
  EditContainerScreen,
  NewContainerScreen,
  AddItemsScreen,
  EditItemScreen,
  TeamsScreen,
  TeamDetailScreen,
  QRScannerScreen,
} from '../screens';
import { useStore } from '../store/useStore';
import { networkStatus } from '../services/networkStatus';
import { useTheme, Theme } from '../theme';
import { Logo } from '../ui';
import { demoMode } from '../dev/demoMode';
import { useQueueAutoSync } from '../hooks/useQueueAutoSync';
import { Tabs } from './Tabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

function navigationTheme(theme: Theme): NavTheme {
  const base = theme.isDark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.accent,
      background: theme.colors.bg,
      card: theme.colors.surface,
      text: theme.colors.ink,
      border: theme.colors.line,
      notification: theme.colors.accent,
    },
    fonts: {
      regular: { fontFamily: theme.fonts.body, fontWeight: '400' },
      medium: { fontFamily: theme.fonts.bodyMedium, fontWeight: '500' },
      bold: { fontFamily: theme.fonts.bodySemi, fontWeight: '600' },
      heavy: { fontFamily: theme.fonts.display, fontWeight: '700' },
    },
  };
}

/** Lanzamiento: mismo fondo y símbolo que LaunchScreen, sin salto visual. */
function Splash() {
  const theme = useTheme();
  return (
    <View style={[styles.splash, { backgroundColor: theme.colors.bg }]}>
      <Logo size={96} />
    </View>
  );
}

/** Sin interfaz: sincronización automática de la cola, solo con sesión. */
function QueueAutoSync() {
  useQueueAutoSync();
  return null;
}

export function RootNavigator() {
  const theme = useTheme();
  const isAuthenticated = useStore(s => s.isAuthenticated);
  const isLoading = useStore(s => s.isLoading);
  const loadAuthState = useStore(s => s.loadAuthState);
  const navTheme = useMemo(() => navigationTheme(theme), [theme]);
  // Hojas de formulario (Nueva caja / Editar caja): detents nativos.
  const sheetOptions = useMemo(
    () => ({
      presentation: 'formSheet' as const,
      sheetAllowedDetents: [0.94],
      sheetGrabberVisible: true,
      sheetCornerRadius: theme.radius.sheet,
      contentStyle: { backgroundColor: theme.colors.surface },
    }),
    [theme],
  );

  useEffect(() => {
    networkStatus.initialize();
    loadAuthState();
    return () => {
      networkStatus.cleanup();
    };
  }, [loadAuthState]);

  return (
    <>
      <StatusBar
        barStyle={theme.isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.bg}
      />
      {!isLoading && isAuthenticated ? <QueueAutoSync /> : null}
      {isLoading ? (
        <Splash />
      ) : (
        <NavigationContainer
          theme={navTheme}
          initialState={demoMode.initialState}
        >
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: theme.colors.bg },
            }}
          >
            {isAuthenticated ? (
              <>
                <Stack.Screen name="Main" component={Tabs} />
                <Stack.Screen
                  name="Scanner"
                  component={QRScannerScreen}
                  options={{
                    presentation: 'fullScreenModal',
                    animation: 'slide_from_bottom',
                  }}
                />
                <Stack.Screen
                  name="ContainerDetail"
                  component={ContainerDetailScreen}
                />
                <Stack.Screen
                  name="EditContainer"
                  component={EditContainerScreen}
                  options={sheetOptions}
                />
                <Stack.Screen
                  name="NewContainer"
                  component={NewContainerScreen}
                  options={sheetOptions}
                />
                <Stack.Screen name="AddItems" component={AddItemsScreen} />
                <Stack.Screen name="EditItem" component={EditItemScreen} />
                <Stack.Screen name="Teams" component={TeamsScreen} />
                <Stack.Screen name="TeamDetail" component={TeamDetailScreen} />
              </>
            ) : (
              <>
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="Register" component={RegisterScreen} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
