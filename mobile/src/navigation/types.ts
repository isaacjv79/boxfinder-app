import type {
  CompositeNavigationProp,
  NavigatorScreenParams,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { Container, Item } from '../types';

/** Pestañas. Escanear no es pestaña: es el botón central que abre `Scanner`. */
export type MainTabParamList = {
  /** Cajas. */
  Home: undefined;
  SearchTab: undefined;
  Borrowed: undefined;
  /** «Yo»: perfil, equipos, sincronización, cuenta. */
  Profile: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
  /** Visor a pantalla completa (modal). */
  Scanner: undefined;
  ContainerDetail: { containerId: string };
  /** Hoja (formSheet). */
  EditContainer: { container: Container };
  /** Hoja (formSheet). El escáner llega aquí con una etiqueta sin caja. */
  NewContainer: { pendingQrCode?: string } | undefined;
  AddItems: { containerId: string; qrCode: string };
  EditItem: { item: Item };
  Teams: undefined;
  TeamDetail: { teamId: string };
};

/** Navegación desde una pantalla apilada. */
export type RootNavigation = NativeStackNavigationProp<RootStackParamList>;

/** Navegación desde una pestaña: puede ir a sus hermanas y a la pila raíz. */
export type TabNavigation<
  T extends keyof MainTabParamList = keyof MainTabParamList,
> = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, T>,
  NativeStackNavigationProp<RootStackParamList>
>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
