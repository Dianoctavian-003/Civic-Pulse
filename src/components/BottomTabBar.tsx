import { Ionicons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ThemeColors } from '../theme/colors';

export type CivicPulseTab = 'home' | 'reports' | 'documents' | 'profile';

interface TabDefinition {
  id: CivicPulseTab;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  activeIcon: React.ComponentProps<typeof Ionicons>['name'];
}

interface BottomTabBarProps {
  activeTab: CivicPulseTab;
  onSelectTab: (tab: CivicPulseTab) => void;
  theme: ThemeColors;
}

const TABS: TabDefinition[] = [
  { id: 'home', label: 'Beranda', icon: 'home-outline', activeIcon: 'home' },
  {
    id: 'reports',
    label: 'Laporan',
    icon: 'alert-circle-outline',
    activeIcon: 'alert-circle',
  },
  {
    id: 'documents',
    label: 'Dokumen',
    icon: 'folder-open-outline',
    activeIcon: 'folder-open',
  },
  {
    id: 'profile',
    label: 'Profil',
    icon: 'person-circle-outline',
    activeIcon: 'person-circle',
  },
];

export const BottomTabBar = React.memo(function BottomTabBar({
  activeTab,
  onSelectTab,
  theme,
}: BottomTabBarProps) {
  return (
    <View
      testID="bottom-tab-bar"
      style={[
        styles.container,
        { backgroundColor: theme.surface, borderTopColor: theme.border },
      ]}
    >
      {TABS.map((tab) => (
        <TabButton
          key={tab.id}
          tab={tab}
          isActive={activeTab === tab.id}
          onSelectTab={onSelectTab}
          theme={theme}
        />
      ))}
    </View>
  );
});

interface TabButtonProps {
  tab: TabDefinition;
  isActive: boolean;
  onSelectTab: (tab: CivicPulseTab) => void;
  theme: ThemeColors;
}

const TabButton = React.memo(function TabButton({
  tab,
  isActive,
  onSelectTab,
  theme,
}: TabButtonProps) {
  const handlePress = useCallback(() => {
    onSelectTab(tab.id);
  }, [onSelectTab, tab.id]);

  return (
    <Pressable
      testID={`bottom-tab-${tab.id}`}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.tab,
        isActive && { backgroundColor: theme.accentSoft },
        pressed && styles.pressed,
      ]}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: isActive }}
    >
      <Ionicons
        name={isActive ? tab.activeIcon : tab.icon}
        size={21}
        color={isActive ? theme.accentText : theme.textMuted}
      />
      <Text
        style={[
          styles.label,
          { color: isActive ? theme.accentText : theme.textMuted },
          isActive && styles.activeLabel,
        ]}
      >
        {tab.label}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tab: {
    flex: 1,
    minHeight: 54,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 3,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
  },
  activeLabel: {
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },
});
