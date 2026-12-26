import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { ThemeColors } from '../theme/colors';

interface AppHeaderProps {
  theme: ThemeColors;
  actions: ReactNode;
  greeting?: string;
  isLandscape: boolean;
}

export const AppHeader = React.memo(function AppHeader({
  theme,
  actions,
  greeting,
  isLandscape,
}: AppHeaderProps) {
  return (
    <LinearGradient
      testID="app-header"
      colors={[theme.brandGradientStart, theme.brandGradientEnd] as const}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.header, isLandscape && styles.headerLandscape]}
    >
      <View testID="header-top-row" style={styles.topRow}>
        <View style={styles.brand}>
          <View
            testID="app-header-logo"
            style={[
              styles.logo,
              { backgroundColor: theme.headerActionBg },
            ]}
          >
            <Image
              source={require('../../assets/android-icon-foreground.png')}
              resizeMode="contain"
              style={styles.logoImage}
            />
          </View>
          <View style={styles.brandText}>
            <Text
              testID="app-header-title"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.title, { color: theme.headerActionText }]}
            >
              Civic Pulse
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.tagline, { color: theme.headerActionText }]}
            >
              Lapor. Peduli. Bersama.
            </Text>
          </View>
        </View>
        {actions}
      </View>
      {greeting ? (
        <Text
          testID="home-header-greeting"
          style={[styles.greeting, { color: theme.headerActionText }]}
        >
          {greeting}
        </Text>
      ) : (
        <View
          testID="header-greeting-spacer"
          style={styles.greetingSpacer}
        />
      )}
    </LinearGradient>
  );
});

const styles = StyleSheet.create({
  header: {
    minHeight: 112,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  headerLandscape: {
    paddingVertical: 6,
  },
  topRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brand: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  logo: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    overflow: 'hidden',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  tagline: {
    fontSize: 10,
  },
  greeting: {
    minHeight: 32,
    paddingLeft: 2,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
  },
  greetingSpacer: {
    minHeight: 32,
  },
});
