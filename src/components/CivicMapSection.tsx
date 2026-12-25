import { Ionicons } from '@expo/vector-icons';
import { useAssets } from 'expo-asset';
import { File } from 'expo-file-system';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import WebView from 'react-native-webview';
import type { WebViewSharedProps } from 'react-native-webview/lib/WebViewTypes';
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
import { LoadingSkeleton } from './LoadingSkeleton';
import leafletCssAsset from '../../assets/leaflet/leaflet.css.txt';
import leafletJsAsset from '../../assets/leaflet/leaflet.js.txt';
import { createCivicMapHtml } from './civicMapHtml';

interface MapWebViewHandle {
  injectJavaScript: (script: string) => void;
}

export interface CivicMapViewport {
  center: Coordinates;
  zoom: number;
}

type CivicWebViewProps = WebViewSharedProps & {
  userAgent: string;
  domStorageEnabled: boolean;
  scrollEnabled: boolean;
  bounces?: boolean;
  overScrollMode?: 'always' | 'content' | 'never';
};

type CivicWebViewComponent = React.ForwardRefExoticComponent<
  CivicWebViewProps & React.RefAttributes<MapWebViewHandle>
>;

// The package's cross-platform declaration collapses platform props to `never`.
const TypedWebView = WebView as unknown as CivicWebViewComponent;

export interface CivicMapSectionProps {
  userCoords: Coordinates | null;
  reports: ReportWithDistance[];
  zones: DisasterZone[];
  selectedReportId: string | null;
  trackingConfig: AdaptiveTrackingConfig;
  isTracking: boolean;
  viewport: CivicMapViewport | null;
  onViewportChange: (viewport: CivicMapViewport) => void;
  isSimulated?: boolean;
  onSelectReport: (reportId: string) => void;
  theme: ThemeColors;
}

interface MapReportPayload {
  id: string;
  title: string;
  address: string;
  distance: string;
  category: ReportCategory;
  categoryLabel: string;
  categoryCode: string;
  categoryColor: string;
  severity: ReportWithDistance['severity'];
  status: ReportWithDistance['status'];
  coordinate: Coordinates;
}

interface MapZonePayload {
  id: string;
  name: string;
  center: Coordinates;
  radiusMeters: number;
  fillColor: string;
  strokeColor: string;
}

interface MapPayload {
  userCoords: Coordinates | null;
  selectedReportId: string | null;
  themeMode: ThemeColors['mode'];
  reports: MapReportPayload[];
  zones: MapZonePayload[];
  colors: {
    markerBorder: string;
    selectedMarkerRing: string;
    selectedMarkerBg: string;
    userMarkerHalo: string;
    userMarkerCore: string;
    resolvedMarkerBg: string;
  };
}

type MapWebViewMessage =
  | { type: 'map-ready'; center: Coordinates; zoom: number }
  | { type: 'map-error' }
  | { type: 'tile-offline' }
  | { type: 'tile-online' }
  | { type: 'viewport-changed'; center: Coordinates; zoom: number }
  | { type: 'report-selected'; reportId: string };

function isCoordinates(value: unknown): value is Coordinates {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return (
    'latitude' in value &&
    typeof value.latitude === 'number' &&
    Number.isFinite(value.latitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    'longitude' in value &&
    typeof value.longitude === 'number' &&
    Number.isFinite(value.longitude) &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
}

function isMapWebViewMessage(value: unknown): value is MapWebViewMessage {
  if (typeof value !== 'object' || value === null || !('type' in value)) {
    return false;
  }

  if (value.type === 'map-ready') {
    return (
      'center' in value &&
      isCoordinates(value.center) &&
      'zoom' in value &&
      typeof value.zoom === 'number' &&
      Number.isFinite(value.zoom) &&
      value.zoom >= 0 &&
      value.zoom <= 19
    );
  }

  if (
    value.type === 'map-error' ||
    value.type === 'tile-offline' ||
    value.type === 'tile-online'
  ) {
    return true;
  }

  if (value.type === 'viewport-changed') {
    return (
      'center' in value &&
      isCoordinates(value.center) &&
      'zoom' in value &&
      typeof value.zoom === 'number' &&
      Number.isFinite(value.zoom) &&
      value.zoom >= 0 &&
      value.zoom <= 19
    );
  }

  return (
    value.type === 'report-selected' &&
    'reportId' in value &&
    typeof value.reportId === 'string'
  );
}

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  road_damage: 'Kerusakan jalan',
  flooding: 'Banjir',
  broken_bridge: 'Jembatan rusak',
  fallen_tree: 'Pohon tumbang',
  streetlight_out: 'Lampu jalan',
  drainage_clog: 'Drainase tersumbat',
  landslide: 'Tanah longsor',
  waste_accumulation: 'Sampah menumpuk',
  facility_damage: 'Kerusakan fasilitas umum',
  other: 'Lainnya',
};

const CATEGORY_CODES: Record<ReportCategory, string> = {
  road_damage: 'J',
  flooding: 'B',
  broken_bridge: 'JB',
  fallen_tree: 'P',
  streetlight_out: 'L',
  drainage_clog: 'D',
  landslide: 'TL',
  waste_accumulation: 'S',
  facility_damage: 'F',
  other: 'O',
};

export const CivicMapSection = React.memo(function CivicMapSection({
  userCoords,
  reports,
  zones,
  selectedReportId,
  trackingConfig,
  isTracking,
  viewport,
  onViewportChange,
  isSimulated = false,
  onSelectReport,
  theme,
}: CivicMapSectionProps) {
  const [leafletAssets, leafletAssetsError] = useAssets([
    leafletJsAsset,
    leafletCssAsset,
  ]);
  const mapRef = useRef<MapWebViewHandle | null>(null);
  const pendingCenterRef = useRef<Coordinates | null>(null);
  const pendingViewportRestoreRef = useRef(false);
  const skipAutoCenterRef = useRef(false);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const isMountedRef = useRef(true);
  const [isWebViewReady, setIsWebViewReady] = useState(false);
  const [isMapUnavailable, setIsMapUnavailable] = useState(false);
  const [isTileOffline, setIsTileOffline] = useState(false);
  const [mapLoadAttempt, setMapLoadAttempt] = useState(0);
  const [mapHtml, setMapHtml] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      mapRef.current = null;
      pendingCenterRef.current = null;
    };
  }, []);

  useEffect(() => {
    let isActive = true;

    if (leafletAssetsError) {
      console.error('Unable to load bundled Leaflet assets.', leafletAssetsError);
      setIsMapUnavailable(true);
      return () => {
        isActive = false;
      };
    }

    if (!leafletAssets) {
      return () => {
        isActive = false;
      };
    }

    const loadMapHtml = async () => {
      try {
        const [leafletJs, leafletCss] = await Promise.all(
          leafletAssets.map(async (asset) => {
            if (!asset.localUri) {
              throw new Error('A bundled Leaflet asset has no local URI.');
            }
            return new File(asset.localUri).text();
          })
        );

        if (isActive) {
          setMapHtml(createCivicMapHtml(leafletCss, leafletJs));
        }
      } catch (error) {
        if (isActive) {
          console.error('Unable to read bundled Leaflet assets.', error);
          setIsMapUnavailable(true);
        }
      }
    };

    void loadMapHtml();
    return () => {
      isActive = false;
    };
  }, [leafletAssets, leafletAssetsError]);

  const selectedReport = useMemo(
    () => reports.find((item) => item.id === selectedReportId) ?? null,
    [reports, selectedReportId]
  );

  const serializedMapData = useMemo(() => {
    const payload: MapPayload = {
      userCoords,
      selectedReportId,
      themeMode: theme.mode,
      reports: reports.map((report) => ({
        id: report.id,
        title: report.title,
        address: report.address,
        distance: formatDistance(report.distanceMeters),
        category: report.category,
        categoryLabel: CATEGORY_LABELS[report.category],
        categoryCode: CATEGORY_CODES[report.category],
        categoryColor: theme.categoryColors[report.category],
        severity: report.severity,
        status: report.status,
        coordinate: report.coordinate,
      })),
      zones: zones.map((zone) => ({
        id: zone.id,
        name: zone.name,
        center: zone.center,
        radiusMeters: zone.radiusMeters,
        fillColor: theme.zoneColors[zone.riskLevel].fill,
        strokeColor: theme.zoneColors[zone.riskLevel].stroke,
      })),
      colors: {
        markerBorder: theme.markerBorder,
        selectedMarkerRing: theme.selectedMarkerRing,
        selectedMarkerBg: theme.selectedMarkerBg,
        userMarkerHalo: theme.userMarkerHalo,
        userMarkerCore: theme.userMarkerCore,
        resolvedMarkerBg: theme.activeGreen,
      },
    };
    return JSON.stringify(payload);
  }, [
    reports,
    selectedReportId,
    theme.mode,
    theme.markerBorder,
    theme.selectedMarkerBg,
    theme.selectedMarkerRing,
    theme.activeGreen,
    theme.categoryColors,
    theme.userMarkerCore,
    theme.userMarkerHalo,
    theme.zoneColors,
    userCoords,
    zones,
  ]);

  const injectCenter = useCallback(
    (target: Coordinates) => {
      if (!isWebViewReady) {
        pendingCenterRef.current = target;
        return;
      }
      mapRef.current?.injectJavaScript(
        `window.centerCivicMap(${JSON.stringify(target)}); true;`
      );
    },
    [isWebViewReady]
  );

  useEffect(() => {
    if (!isWebViewReady) {
      return;
    }
    mapRef.current?.injectJavaScript(
      `window.renderCivicMapData(${serializedMapData}); true;`
    );
    if (pendingViewportRestoreRef.current && viewportRef.current) {
      pendingViewportRestoreRef.current = false;
      mapRef.current?.injectJavaScript(
        `window.restoreCivicMapViewport(${JSON.stringify(viewportRef.current)}); true;`
      );
    }
  }, [isWebViewReady, serializedMapData]);

  useEffect(() => {
    if (!isWebViewReady || !pendingCenterRef.current) {
      return;
    }
    const target = pendingCenterRef.current;
    pendingCenterRef.current = null;
    injectCenter(target);
  }, [injectCenter, isWebViewReady]);

  useEffect(() => {
    if (!isWebViewReady) {
      return;
    }
    if (!isTracking || !userCoords || selectedReport) {
      skipAutoCenterRef.current = false;
      return;
    }
    if (skipAutoCenterRef.current) {
      skipAutoCenterRef.current = false;
      return;
    }
    injectCenter(userCoords);
  }, [injectCenter, isTracking, isWebViewReady, selectedReport, userCoords]);

  const handleRecenter = useCallback(() => {
    injectCenter(
      userCoords ?? selectedReport?.coordinate ?? DEFAULT_MAP_CENTER
    );
  }, [injectCenter, selectedReport, userCoords]);

  const handleRetryTiles = useCallback(() => {
    setIsTileOffline(false);
    if (isMapUnavailable) {
      setIsMapUnavailable(false);
      setIsWebViewReady(false);
      setMapLoadAttempt((attempt) => attempt + 1);
      return;
    }
    mapRef.current?.injectJavaScript(
      'window.retryCivicMapTiles(); true;'
    );
  }, [isMapUnavailable]);

  const handleWebViewMessage = useCallback(
    (event: { nativeEvent: { data: string } }) => {
      if (!isMountedRef.current) {
        return;
      }

      let message: unknown;
      try {
        message = JSON.parse(event.nativeEvent.data);
      } catch (error) {
        console.error('Invalid message received from the map WebView.', error);
        return;
      }

      if (!isMapWebViewMessage(message)) {
        return;
      }

      switch (message.type) {
        case 'map-ready':
          setIsMapUnavailable(false);
          if (viewportRef.current) {
            pendingViewportRestoreRef.current = true;
            skipAutoCenterRef.current = true;
          } else {
            onViewportChange({
              center: message.center,
              zoom: message.zoom,
            });
          }
          setIsWebViewReady(true);
          break;
        case 'map-error':
          setIsMapUnavailable(true);
          setIsTileOffline(true);
          break;
        case 'tile-offline':
          setIsTileOffline(true);
          break;
        case 'tile-online':
          setIsTileOffline(false);
          break;
        case 'viewport-changed':
          onViewportChange({
            center: message.center,
            zoom: message.zoom,
          });
          break;
        case 'report-selected':
          onSelectReport(message.reportId);
          break;
      }
    },
    [onSelectReport, onViewportChange]
  );

  const handleWebViewError = useCallback(() => {
    if (!isMountedRef.current) {
      return;
    }
    setIsMapUnavailable(true);
    setIsTileOffline(true);
  }, []);

  const handleOpenAttribution = useCallback(() => {
    Linking.openURL('https://www.openstreetmap.org/copyright').catch((error) => {
      console.error('Unable to open OpenStreetMap attribution.', error);
    });
  }, []);

  const center = userCoords ?? DEFAULT_MAP_CENTER;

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
      {isMapUnavailable ? (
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
          <Text style={[styles.fallbackCoords, { color: theme.textSecondary }]}>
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
                      borderColor: isSelected ? theme.accent : theme.border,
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
          <Text style={[styles.fallbackCoords, { color: theme.textSecondary }]}>
            {zones.length} zona geofence tetap tersedia
          </Text>
        </View>
      ) : mapHtml ? (
        <TypedWebView
          key={`civic-map-${mapLoadAttempt}`}
          ref={mapRef}
          testID="civic-map-view"
          style={styles.map}
          source={{ html: mapHtml }}
          userAgent="CivicPulse/1.0"
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled
          bounces={false}
          overScrollMode="never"
          onMessage={handleWebViewMessage}
          onError={handleWebViewError}
        />
      ) : (
        <LoadingSkeleton
          testID="civic-map-loading"
          color={theme.surfaceMuted}
          style={styles.mapLoading}
        >
          <Text style={[styles.mapLoadingText, { color: theme.textSecondary }]}>
            Menyiapkan peta...
          </Text>
          <View
            style={[
              styles.mapSkeletonRoad,
              { backgroundColor: theme.border },
            ]}
          />
          <View
            style={[
              styles.mapSkeletonRoad,
              styles.mapSkeletonRoadShort,
              { backgroundColor: theme.border },
            ]}
          />
          <View
            style={[
              styles.mapSkeletonMarker,
              { backgroundColor: theme.accent },
            ]}
          />
        </LoadingSkeleton>
      )}

      {isTileOffline ? (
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
            Tile peta offline · Marker & zona tetap aktif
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
            <Text style={[styles.retryTileText, { color: theme.warningText }]}>
              Coba Lagi
            </Text>
          </Pressable>
        </View>
      ) : null}

      <Pressable
        testID="map-attribution-badge"
        onPress={handleOpenAttribution}
        style={[
          styles.attributionBadge,
          { backgroundColor: theme.overlayBg },
        ]}
        accessibilityRole="link"
        accessibilityLabel="Atribusi OpenStreetMap"
      >
        <Text style={[styles.attributionText, { color: theme.overlayText }]}>
          © OpenStreetMap contributors
        </Text>
      </Pressable>

      {!isMapUnavailable ? (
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
                ? theme.accent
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
    flex: 1,
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  mapLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 20,
  },
  mapSkeletonRoad: {
    width: '75%',
    height: 10,
    borderRadius: 999,
  },
  mapSkeletonRoadShort: {
    width: '48%',
  },
  mapSkeletonMarker: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  mapLoadingText: {
    fontSize: 12,
    fontWeight: '600',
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
