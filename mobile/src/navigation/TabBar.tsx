import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CircleUser,
  Handshake,
  Package,
  ScanLine,
  Search,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../theme';
import { t } from '../i18n/es';
import { Pressable, Text, haptics } from '../ui';
import type { MainTabParamList, RootNavigation } from './types';

const tabs: Record<
  keyof MainTabParamList,
  { label: string; icon: LucideIcon }
> = {
  Home: { label: t.tabs.boxes, icon: Package },
  SearchTab: { label: t.tabs.search, icon: Search },
  Borrowed: { label: t.tabs.borrowed, icon: Handshake },
  Profile: { label: t.tabs.profile, icon: CircleUser },
};

/** Barra propia: 4 pestañas y el botón central de escanear, que flota sobre el borde. */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const rootNavigation = useNavigation<RootNavigation>();
  const { colors } = theme;

  const renderTab = (index: number) => {
    const route = state.routes[index];
    const meta = tabs[route.name as keyof MainTabParamList];
    const focused = state.index === index;
    const Icon = meta.icon;

    const onPress = () => {
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        haptics.selection();
        navigation.navigate(route.name, route.params);
      }
    };

    return (
      <Pressable
        key={route.key}
        onPress={onPress}
        onLongPress={() =>
          navigation.emit({ type: 'tabLongPress', target: route.key })
        }
        accessibilityRole="tab"
        accessibilityLabel={meta.label}
        accessibilityState={{ selected: focused }}
        style={styles.tab}
      >
        {/* Cinta de precinto sobre la pestaña activa. */}
        <View
          style={[
            styles.tape,
            { backgroundColor: focused ? colors.accent : 'transparent' },
          ]}
        />
        <Icon
          size={22}
          strokeWidth={focused ? 2 : 1.75}
          color={focused ? colors.ink : colors.inkMuted}
        />
        <Text
          variant="caption"
          maxFontSizeMultiplier={1.15}
          style={[
            styles.label,
            {
              color: focused ? colors.ink : colors.inkMuted,
              fontFamily: focused
                ? theme.fonts.bodySemi
                : theme.fonts.bodyMedium,
            },
          ]}
        >
          {meta.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {renderTab(0)}
      {renderTab(1)}
      <View style={styles.scanSlot}>
        <Pressable
          onPress={() => rootNavigation.navigate('Scanner')}
          haptic="light"
          accessibilityLabel={t.tabs.scan}
          accessibilityHint={t.tabs.scanHint}
          style={[
            styles.scanButton,
            theme.floating,
            { backgroundColor: colors.accent, borderColor: colors.bg },
          ]}
        >
          <ScanLine size={26} strokeWidth={2} color={colors.onAccent} />
        </Pressable>
        <Text
          variant="caption"
          maxFontSizeMultiplier={1.15}
          style={[
            styles.label,
            { color: colors.inkMuted, fontFamily: theme.fonts.bodyMedium },
          ]}
        >
          {t.tabs.scan}
        </Text>
      </View>
      {renderTab(2)}
      {renderTab(3)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingBottom: 4,
    minHeight: 56,
    gap: 3,
  },
  tape: {
    width: 22,
    height: 3,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginBottom: 7,
  },
  label: { marginTop: 1 },
  scanSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
    gap: 3,
  },
  scanButton: {
    width: 60,
    height: 60,
    borderRadius: 20,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
  },
});
