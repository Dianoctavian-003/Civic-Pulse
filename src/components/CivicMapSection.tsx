import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker, UrlTile } from 'react-native-maps';
import { DEFAULT_MAP_CENTER } from '../data/mockCivicData';
import { ThemeColors } from '../theme/colors';
import {
  AdaptiveTrackingConfig,
  Coordinates,
  DisasterZone,
  ReportCategory,
  ReportWithDistance,
} from '../types/civic';
import { formatDistance } from '../utils/spatial';

interface CivicMapSectionProps {
  userCoords: Coordinates | null;
  reports: ReportWithDistance[];
  zones: DisasterZone[];
  selectedReportId: string | null;
  trackingConfig: AdaptiveTrackingConfig;
  isTracking: boolean;
  isSimulated?: boolean;
  onSelectReport: (reportId: string) => void;
  theme: ThemeColors;
}

const CATEGORY_ICONS: Record<
  ReportCategory,
  React.ComponentProps<typeof Ionicons>['name']
> = {
  road_damage: 'construct',
  flooding: 'water',
  broken_bridge: 'warning',
  fallen_tree: 'leaf',
  streetlight_out: 'bulb',
  drainage_clog: 'funnel',
};

interface CivicReportMarkerProps {
  report: ReportWithDistance;
  isSelected: boolean;
  onSelectReport: (reportId: string) => void;
  theme: ThemeColors;
}

const CivicReportMarker = React.memo(function CivicReportMarker({
  report,
  isSelected,
  onSelectReport,
  theme,
}: CivicReportMarkerProps) {
  const handlePress = useCallback(() => {
    onSelectReport(report.id);
  }, [onSelectReport, report.id]);

  const pinColor = isSelected
    ? theme.selectedMarkerBg
    : theme.severityColors[report.severity];
  const iconName = CATEGORY_ICONS[report.category];

  return (
    <Marker
      testID={`map-marker-${report.id}`}
      coordinate={report.coordinate}
      title={report.title}
      description={`${report.address} • ${formatDistance(report.distanceMeters)}`}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={isSelected}
      onPress={handlePress}
    >
      <View style={styles.customMarkerWrapper}>
        <View
          style={[
            styles.customMarkerBadge,
            {
              backgroundColor: pinColor,
              borderColor: isSelected
                ? theme.selectedMarkerRing
                : theme.markerBorder,
              shadowColor: theme.shadowColor,
            },
            isSelected && styles.customMarkerBadgeSelected,
          ]}
        >
          <Ionicons name={iconName} size={13} color={theme.activeGreenText} />
        </View>
        <View style={[styles.customMarkerTip, { borderTopColor: pinColor }]} />
      </View>
    </Marker>
  );
});

function canRenderNativeAndroidMap(): boolean {
  if (Platform.OS !== 'android') {
    return true;
  }

  const exponentConstants = (
    globalThis as {
      expo?: {
        modules?: {
          ExponentConstants?: {
            executionEnvironment?: string;
            manifest?: string | { extra?: { hasGoogleMapsApiKey?: boolean } };
          };
        };
      };
    }
  ).expo?.modules?.ExponentConstants;

  const executionEnvironment = exponentConstants?.executionEnvironment;

  // In Expo Go or Jest test environment, MapView mounts safely without a standalone manifest key.
  if (!executionEnvironment || executionEnvironment === 'storeClient') {
    return true;
  }

  if (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY) {
    return true;
  }

  const rawManifest = exponentConstants?.manifest;
  if (typeof rawManifest === 'string') {
    try {
      const parsed = JSON.parse(rawManifest) as {
        extra?: { hasGoogleMapsApiKey?: boolean };
      };
      return Boolean(parsed.extra?.hasGoogleMapsApiKey);
    } catch {
      return false;
    }
  }

  return Boolean(rawManifest?.extra?.hasGoogleMapsApiKey);
}

export const CivicMapSection = React.memo(function CivicMapSection({
  userCoords,
  reports,
  zones,
  selectedReportId,
  trackingConfig,
  isTracking,
  isSimulated = false,
  onSelectReport,
  theme,
}: CivicMapSectionProps) {
  const center = userCoords ?? DEFAULT_MAP_CENTER;
  const nativeMapAvailable = useMemo(() => canRenderNativeAndroidMap(), []);
  const mapRef = useRef<MapView | null>(null);
  const [isTileOffline, setIsTileOffline] = useState(false);
  const [tileCheckAttempt, setTileCheckAttempt] = useState(0);

  const selectedReport = useMemo(
    () => reports.find((item) => item.id === selectedReportId) ?? null,
    [reports, selectedReportId]
  );

  const handleRetryTiles = useCallback(() => {
    setIsTileOffline(false);
    setTileCheckAttempt((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!nativeMapAvailable || typeof fetch !== 'function') {
      return;
    }

    let isMounted = true;
    const controller =
      typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => {
          controller.abort();
        }, 4000)
      : null;

    fetch(theme.tileProbeUrl, {
      method: 'HEAD',
      ...(controller ? { signal: controller.signal } : {}),
    })
      .then((response) => {
        if (isMounted) {
          setIsTileOffline(!response.ok);
        }
      })
      .catch(() => {
        if (isMounted) {
          setIsTileOffline(true);
        }
      })
      .finally(() => {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
      });

    return () => {
      isMounted = false;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      controller?.abort();
    };
  }, [nativeMapAvailable, theme.tileProbeUrl, tileCheckAttempt]);

  const handleRecenter = useCallback(() => {
    const target = userCoords ?? selectedReport?.coordinate ?? DEFAULT_MAP_CENTER;
    mapRef.current?.animateToRegion(
      {
        latitude: target.latitude,
        longitude: target.longitude,
        latitudeDelta: 0.018,
        longitudeDelta: 0.018,
      },
      350
    );
  }, [selectedReport, userCoords]);

  useEffect(() => {
    if (!nativeMapAvailable || !isTracking || !userCoords || selectedReport) {
      return;
    }
    mapRef.current?.animateToRegion(
      {
        latitude: userCoords.latitude,
        longitude: userCoords.longitude,
        latitudeDelta: 0.018,
        longitudeDelta: 0.018,
      },
      300
    );
  }, [isTracking, nativeMapAvailable, selectedReport, userCoords]);

  useEffect(() => {
    if (!selectedReport || !nativeMapAvailable) {
      return;
    }
    mapRef.current?.animateToRegion(
      {
        latitude: selectedReport.coordinate.latitude,
        longitude: selectedReport.coordinate.longitude,
        latitudeDelta: 0.016,
        longitudeDelta: 0.016,
      },
      300
    );
  }, [nativeMapAvailable, selectedReport]);

  return (
    <View
      style={[
        styles.container,
        {
          borderColor: theme.border,
          backgroundColor: theme.surfaceMuted,
        },
      ]}
      testID="civic-map-section"
    >
      {nativeMapAvailable ? (
        <MapView
          ref={mapRef}
          testID="civic-map-view"
          style={styles.map}
          mapType="none"
          customMapStyle={theme.mapStyle}
          userInterfaceStyle={theme.mode}
          initialRegion={{
            latitude: center.latitude,
            longitude: center.longitude,
            latitudeDelta: 0.022,
            longitudeDelta: 0.022,
          }}
          showsUserLocation={Boolean(userCoords)}
          showsMyLocationButton={false}
        >
          <UrlTile
            key={`tile-${theme.mode}-${tileCheckAttempt}`}
            testID="civic-url-tile"
            urlTemplate={theme.tileUrlTemplate}
            maximumZ={19}
            minimumZ={1}
            flipY={false}
            tileSize={256}
            shouldReplaceMapContent
            zIndex={-1}
          />
          {zones.map((zone) => {
            const zoneColor = theme.zoneColors[zone.riskLevel];
            return (
              <Circle
                key={zone.id}
                center={zone.center}
                radius={zone.radiusMeters}
                fillColor={zoneColor.fill}
                strokeColor={zoneColor.stroke}
                strokeWidth={2}
              />
            );
          })}

          {userCoords ? (
            <Marker
              testID="user-location-marker"
              coordinate={userCoords}
              title="Lokasi Saya"
              description={`${userCoords.latitude.toFixed(5)}, ${userCoords.longitude.toFixed(5)}`}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
            >
              <View
                style={[
                  styles.userMarkerOuter,
                  { backgroundColor: theme.userMarkerHalo },
                ]}
              >
                <View
                  style={[
                    styles.userMarkerInner,
                    {
                      backgroundColor: theme.userMarkerCore,
                      borderColor: theme.markerBorder,
                    },
                  ]}
                />
              </View>
            </Marker>
          ) : null}

          {reports.map((report) => (
            <CivicReportMarker
              key={report.id}
              report={report}
              isSelected={report.id === selectedReportId}
              onSelectReport={onSelectReport}
              theme={theme}
            />
          ))}
        </MapView>
      ) : (
        <View
          style={[styles.fallbackRadar, { backgroundColor: theme.safeBg }]}
          testID="civic-map-fallback"
        >
          <View style={styles.fallbackHeader}>
            <Ionicons name="compass-outline" size={18} color={theme.accent} />
            <Text style={[styles.fallbackTitle, { color: theme.safeText }]}>
              {isSimulated
                ? 'Radar Spasial (Mode Simulasi)'
                : 'Radar Spasial Komunitas (Mode Offline)'}
            </Text>
          </View>
          <Text
            style={[styles.fallbackCoords, { color: theme.textSecondary }]}
          >
            {userCoords ? 'Lokasi Saya: ' : 'Pusat Peta: '}
            {center.latitude.toFixed(5)}, {center.longitude.toFixed(5)}
          </Text>
          <View style={styles.fallbackMarkersRow}>
            {reports.slice(0, 4).map((report) => {
              const isSelected = report.id === selectedReportId;
              return (
                <Pressable
                  key={report.id}
                  onPress={() => onSelectReport(report.id)}
                  style={({ pressed }) => [
                    styles.fallbackPinChip,
                    {
                      backgroundColor: isSelected
                        ? theme.surfaceSelected
                        : theme.surface,
                      borderColor: isSelected
                        ? theme.accent
                        : theme.border,
                    },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Fokus laporan ${report.title}`}
                  accessibilityState={{ selected: isSelected }}
                >
                  <View
                    style={[
                      styles.pinDot,
                      { backgroundColor: theme.severityColors[report.severity] },
                    ]}
                  />
                  <Text
                    numberOfLines={1}
                    style={[styles.fallbackPinText, { color: theme.text }]}
                  >
                    {report.title} ({formatDistance(report.distanceMeters)})
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {nativeMapAvailable && isTileOffline ? (
        <View
          testID="map-tile-offline-banner"
          style={[
            styles.offlineTileBanner,
            {
              backgroundColor: theme.warningBg,
              borderColor: theme.warningBorder,
            },
          ]}
        >
          <Ionicons
            name="cloud-offline-outline"
            size={14}
            color={theme.warningText}
          />
          <Text
            style={[styles.offlineTileText, { color: theme.warningText }]}
            numberOfLines={1}
          >
            Tile peta offline · Marker & zona aktif
          </Text>
          <Pressable
            testID="retry-map-tiles-button"
            onPress={handleRetryTiles}
            style={({ pressed }) => [
              styles.retryTileButton,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Muat ulang tile peta"
            accessibilityState={{ disabled: false }}
          >
            <Text
              style={[styles.retryTileText, { color: theme.warningText }]}
            >
              Coba Lagi
            </Text>
          </Pressable>
        </View>
      ) : null}

      {nativeMapAvailable ? (
        <View
          testID="map-attribution-badge"
          style={[
            styles.attributionBadge,
            { backgroundColor: theme.overlayBg },
          ]}
        >
          <Text style={[styles.attributionText, { color: theme.overlayText }]}>
            © OpenStreetMap · © CARTO
          </Text>
        </View>
      ) : null}

      {nativeMapAvailable ? (
        <Pressable
          testID="recenter-map-button"
          onPress={handleRecenter}
          style={({ pressed }) => [
            styles.recenterButton,
            {
              backgroundColor: theme.recenterBg,
              borderColor: theme.border,
            },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Pusatkan peta ke lokasi aktif"
          accessibilityState={{ disabled: false }}
        >
          <Ionicons name="locate" size={18} color={theme.recenterIcon} />
        </Pressable>
      ) : null}

      <View
        style={[
          styles.telemetryOverlay,
          { backgroundColor: theme.overlayBg },
        ]}
        testID="tracking-profile-pill"
      >
        <View
          style={[
            styles.statusDot,
            {
              backgroundColor: isTracking
                ? theme.activeGreen
                : theme.statusInactiveDot,
            },
          ]}
        />
        <Text style={[styles.telemetryText, { color: theme.overlayText }]}>
          {trackingConfig.label} • {zones.length} Zona
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 210,
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
  },
  map: {
    flex: 1,
  },
  customMarkerWrapper: {
    alignItems: 'center',
  },
  userMarkerOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userMarkerInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  customMarkerBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    elevation: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  customMarkerBadgeSelected: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2.5,
  },
  customMarkerTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
  recenterButton: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    elevation: 3,
  },
  telemetryOverlay: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  attributionBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  attributionText: {
    fontSize: 9,
    fontWeight: '600',
  },
  offlineTileBanner: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 138,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingLeft: 8,
    paddingRight: 2,
    minHeight: 36,
    gap: 4,
  },
  offlineTileText: {
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
  },
  retryTileButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  retryTileText: {
    fontSize: 10,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  telemetryText: {
    fontSize: 11,
    fontWeight: '600',
  },
  fallbackRadar: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  fallbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fallbackTitle: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  fallbackCoords: {
    fontSize: 11,
    fontWeight: '500',
  },
  fallbackMarkersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 22,
  },
  fallbackPinChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    minHeight: 44,
    maxWidth: '48%',
    gap: 5,
  },
  pinDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  fallbackPinText: {
    fontSize: 11,
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
});
