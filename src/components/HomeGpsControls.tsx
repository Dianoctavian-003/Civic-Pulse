import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ThemeColors } from '../theme/colors';
import type { Coordinates, LocationPermissionState } from '../types/civic';

interface HomeGpsControlsProps {
  theme: ThemeColors;
  isTracking: boolean;
  isSimulated: boolean;
  isResetActive: boolean;
  resetMessage: string | null;
  userCoords: Coordinates | null;
  permissionState: LocationPermissionState;
  lastUpdated: string;
  onToggleTracking: () => void;
  onSimulateNearby: () => void;
  onReset: () => void;
}

export const HomeGpsControls = React.memo(function HomeGpsControls({
  theme,
  isTracking,
  isSimulated,
  isResetActive,
  resetMessage,
  userCoords,
  permissionState,
  lastUpdated,
  onToggleTracking,
  onSimulateNearby,
  onReset,
}: HomeGpsControlsProps) {
  return (
    <View testID="home-gps-controls" style={styles.container}>
      <View testID="toolbar-row" style={styles.toolbarRow}>
        <Pressable
          testID="tracking-toggle-button"
          onPress={onToggleTracking}
          style={({ pressed }) => [
            styles.toolbarButton,
            {
              backgroundColor: isTracking
                ? theme.accent
                : theme.inactiveButtonBg,
              borderColor: isTracking
                ? theme.accent
                : theme.inactiveButtonBorder,
            },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            isTracking ? 'Hentikan pelacakan GPS' : 'Aktifkan pelacakan GPS'
          }
          accessibilityState={{ selected: isTracking }}
        >
          <Ionicons
            name={isTracking ? 'pause-circle' : 'navigate'}
            size={16}
            color={isTracking ? theme.accentSolidText : theme.inactiveButtonText}
          />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            ellipsizeMode="tail"
            style={[
              styles.toolbarButtonText,
              {
                color: isTracking
                  ? theme.accentSolidText
                  : theme.inactiveButtonText,
              },
            ]}
          >
            {isTracking ? 'Hentikan GPS' : 'Lacak GPS'}
          </Text>
        </Pressable>

        <Pressable
          testID="simulate-nearby-button"
          onPress={onSimulateNearby}
          style={({ pressed }) => [
            styles.toolbarButton,
            {
              backgroundColor: isSimulated
                ? theme.accent
                : theme.inactiveButtonBg,
              borderColor: isSimulated
                ? theme.accent
                : theme.inactiveButtonBorder,
            },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Simulasi laporan di sekitar lokasi"
          accessibilityState={{ selected: isSimulated }}
        >
          <Ionicons
            name="locate-outline"
            size={15}
            color={isSimulated ? theme.accentSolidText : theme.inactiveButtonText}
          />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            ellipsizeMode="tail"
            style={[
              styles.toolbarButtonText,
              {
                color: isSimulated
                  ? theme.accentSolidText
                  : theme.inactiveButtonText,
              },
            ]}
          >
            Simulasi Sekitar
          </Text>
        </Pressable>

        <Pressable
          testID="reset-data-button"
          onPress={onReset}
          style={({ pressed }) => [
            styles.toolbarButton,
            {
              backgroundColor: isResetActive
                ? theme.activeGreen
                : theme.inactiveButtonBg,
              borderColor: isResetActive
                ? theme.activeGreenBorder
                : theme.inactiveButtonBorder,
            },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Reset data ke awal"
          accessibilityHint="Mengembalikan data contoh tanpa menghapus laporan buatan Anda."
          accessibilityState={{ selected: isResetActive }}
        >
          <Ionicons
            name="refresh"
            size={15}
            color={
              isResetActive ? theme.activeGreenText : theme.inactiveButtonText
            }
          />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            ellipsizeMode="tail"
            style={[
              styles.toolbarButtonText,
              {
                color: isResetActive
                  ? theme.activeGreenText
                  : theme.inactiveButtonText,
              },
            ]}
          >
            Reset
          </Text>
        </Pressable>
      </View>

      {resetMessage ? (
        <View
          testID="reset-feedback-banner"
          style={[
            styles.infoBanner,
            {
              backgroundColor: theme.safeBg,
              borderColor: theme.safeBorder,
            },
          ]}
        >
          <Ionicons
            name="checkmark-circle"
            size={16}
            color={theme.activeGreen}
          />
          <Text style={[styles.infoText, { color: theme.safeText }]}>
            {resetMessage}
          </Text>
        </View>
      ) : null}

      <View
        testID="gps-status-card"
        style={[
          styles.gpsStatusCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.gpsStatusHeader}>
          <View style={styles.gpsStatusIndicatorRow}>
            <View
              style={[
                styles.gpsDot,
                {
                  backgroundColor: isSimulated
                    ? theme.warningBorder
                    : isTracking
                      ? theme.accent
                      : theme.statusInactiveDot,
                },
              ]}
            />
            <Text
              testID="gps-status-text"
              style={[styles.gpsStatusTitle, { color: theme.text }]}
            >
              {isTracking ? 'GPS aktif' : 'GPS nonaktif'}
            </Text>
          </View>

          {isSimulated ? (
            <View
              testID="simulation-badge"
              style={[
                styles.simulationBadge,
                {
                  backgroundColor: theme.warningBg,
                  borderColor: theme.warningBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.simulationBadgeText,
                  { color: theme.warningText },
                ]}
              >
                Mode Simulasi
              </Text>
            </View>
          ) : null}
        </View>

        <Text
          testID="gps-coordinates-text"
          style={[styles.gpsMetaText, { color: theme.textSecondary }]}
        >
          Koordinat:{' '}
          {userCoords
            ? `${userCoords.latitude.toFixed(5)}, ${userCoords.longitude.toFixed(5)}`
            : 'Belum tersedia'}
        </Text>
        <Text
          testID="gps-last-updated-text"
          style={[styles.gpsMetaText, { color: theme.textMuted }]}
        >
          Update terakhir: {lastUpdated}
        </Text>
        <Text
          testID="permission-status-label"
          style={[styles.gpsMetaText, { color: theme.textMuted }]}
        >
          Izin GPS: {permissionState}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 16,
    gap: 8,
  },
  toolbarButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingHorizontal: 6,
    minHeight: 44,
    minWidth: 44,
    borderRadius: 10,
    gap: 4,
  },
  toolbarButtonText: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  gpsStatusCard: {
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  gpsStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gpsStatusIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gpsDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  gpsStatusTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  gpsMetaText: {
    fontSize: 11,
  },
  simulationBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 999,
  },
  simulationBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },
});
