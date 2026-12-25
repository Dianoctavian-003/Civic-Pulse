import { Ionicons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AdaptiveTrackingConfig, Coordinates } from '../types/civic';
import { ThemeColors } from '../theme/colors';

interface CivicMapPreviewProps {
  userCoords: Coordinates | null;
  reportCount: number;
  zoneCount: number;
  trackingConfig: AdaptiveTrackingConfig;
  isTracking: boolean;
  theme: ThemeColors;
  onPress: () => void;
}

export const CivicMapPreview = React.memo(function CivicMapPreview({
  userCoords,
  reportCount,
  zoneCount,
  trackingConfig,
  isTracking,
  theme,
  onPress,
}: CivicMapPreviewProps) {
  const handlePress = useCallback(() => {
    onPress();
  }, [onPress]);

  return (
    <Pressable
      testID="open-fullscreen-map-button"
      onPress={handlePress}
      style={({ pressed }) => [
        styles.preview,
        { borderColor: theme.border, backgroundColor: theme.surfaceMuted },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Ketuk untuk memperbesar peta"
      accessibilityHint="Membuka peta interaktif layar penuh"
    >
      <View
        style={[
          styles.mapArtwork,
          { backgroundColor: theme.surfaceMuted },
        ]}
        pointerEvents="none"
      >
        <View
          style={[
            styles.road,
            styles.diagonalRoad,
            { backgroundColor: theme.surface },
          ]}
        />
        <View
          style={[
            styles.road,
            styles.horizontalRoad,
            { backgroundColor: theme.surface },
          ]}
        />
        <View
          style={[
            styles.road,
            styles.verticalRoad,
            { backgroundColor: theme.surface },
          ]}
        />
        <View
          style={[
            styles.locationDot,
            { backgroundColor: theme.userMarkerCore, borderColor: theme.surface },
          ]}
        />
        <View
          style={[
            styles.infoCard,
            { backgroundColor: theme.overlayBg, borderColor: theme.border },
          ]}
        >
          <View style={styles.infoHeading}>
            <Ionicons name="map-outline" size={17} color={theme.overlayText} />
            <Text style={[styles.infoTitle, { color: theme.overlayText }]}>
              Pratinjau peta
            </Text>
          </View>
          <Text style={[styles.infoMeta, { color: theme.overlayText }]}>
            {reportCount} laporan · {zoneCount} zona
          </Text>
          <Text style={[styles.infoMeta, { color: theme.overlayText }]}>
            {userCoords
              ? `${userCoords.latitude.toFixed(4)}, ${userCoords.longitude.toFixed(4)}`
              : 'Lokasi saya belum aktif'}
          </Text>
        </View>
        <View testID="map-preview-bottom-actions" style={styles.bottomActions}>
          <View
            style={[styles.trackingPill, { backgroundColor: theme.overlayBg }]}
            testID="tracking-profile-pill"
            pointerEvents="none"
          >
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: isTracking
                    ? theme.accent
                    : theme.statusInactiveDot,
                },
              ]}
            />
            <Text
              style={[styles.trackingText, { color: theme.overlayText }]}
              numberOfLines={1}
            >
              {trackingConfig.label} • {zoneCount} Zona
            </Text>
          </View>
          <View
            testID="map-preview-expand-hint"
            style={[styles.expandHint, { backgroundColor: theme.overlayBg }]}
          >
            <Ionicons
              name="expand-outline"
              size={17}
              color={theme.overlayText}
            />
            <Text style={[styles.expandText, { color: theme.overlayText }]}>
              Ketuk untuk memperbesar
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  preview: {
    height: 210,
    marginHorizontal: 16,
    marginTop: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 16,
  },
  mapArtwork: {
    flex: 1,
    overflow: 'hidden',
  },
  road: {
    position: 'absolute',
    opacity: 0.82,
    borderRadius: 999,
  },
  diagonalRoad: {
    width: '125%',
    height: 22,
    top: '40%',
    left: '-8%',
    transform: [{ rotate: '-13deg' }],
  },
  horizontalRoad: {
    width: '110%',
    height: 12,
    top: '70%',
    left: '-4%',
    transform: [{ rotate: '7deg' }],
  },
  verticalRoad: {
    width: 15,
    height: '135%',
    top: '-15%',
    right: '25%',
    transform: [{ rotate: '20deg' }],
  },
  locationDot: {
    position: 'absolute',
    width: 18,
    height: 18,
    top: '47%',
    right: '31%',
    borderWidth: 4,
    borderRadius: 9,
  },
  infoCard: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 10,
    gap: 3,
  },
  infoHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  infoMeta: {
    fontSize: 10,
    fontWeight: '600',
  },
  bottomActions: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  expandHint: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    borderRadius: 999,
    gap: 4,
  },
  expandText: {
    fontSize: 10,
    fontWeight: '800',
  },
  trackingPill: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: 999,
    gap: 6,
  },
  trackingText: {
    flexShrink: 1,
    fontSize: 10,
    fontWeight: '700',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pressed: {
    opacity: 0.78,
  },
});
