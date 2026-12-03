import React from 'react';
import {
  createBottomTabNavigator,
  BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import {
  HomeScreen,
  SearchScreen,
  BorrowedItemsScreen,
  SettingsScreen,
} from '../screens';
import { t } from '../i18n/es';
import { TabBar } from './TabBar';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const renderTabBar = (props: BottomTabBarProps) => <TabBar {...props} />;

/** Cambiar de pestaña no anima contenido (contrato). */
export function Tabs() {
  return (
    <Tab.Navigator
      tabBar={renderTabBar}
      screenOptions={{ headerShown: false, animation: 'none' }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: t.tabs.boxes }}
      />
      <Tab.Screen
        name="SearchTab"
        component={SearchScreen}
        options={{ title: t.tabs.search }}
      />
      <Tab.Screen
        name="Borrowed"
        component={BorrowedItemsScreen}
        options={{ title: t.tabs.borrowed }}
      />
      <Tab.Screen
        name="Profile"
        component={SettingsScreen}
        options={{ title: t.tabs.profile }}
      />
    </Tab.Navigator>
  );
}
