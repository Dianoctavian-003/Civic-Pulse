import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as ScreenOrientation from 'expo-screen-orientation';
import {
  Alert,
  FlatList,
  ListRenderItem,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CategoryFilterBar } from './src/components/CategoryFilterBar';
import { BottomTabBar, CivicPulseTab } from './src/components/BottomTabBar';
import { CivicMapModal } from './src/components/CivicMapModal';
import type { CivicMapViewport } from './src/components/CivicMapSection';
import { DocumentVaultModal } from './src/components/DocumentVaultModal';
import { GeofenceBanner } from './src/components/GeofenceBanner';
import { HomeOverview } from './src/components/HomeOverview';
import { LoadingSkeleton } from './src/components/LoadingSkeleton';
import { LocalNotificationModal } from './src/components/LocalNotificationModal';
import { ReportCard } from './src/components/ReportCard';
import { ReportCreationModal } from './src/components/ReportCreationModal';
import { ReportDetailModal } from './src/components/ReportDetailModal';
import { ProfileTab } from './src/components/ProfileTab';
import { DEFAULT_MAP_CENTER } from './src/data/mockCivicData';
import { useLocationTracking } from './src/hooks/useLocationTracking';
import { useCommunityReportFeed } from './src/hooks/useCommunityReportFeed';
import { deleteVaultPhoto } from './src/services/documentVault';
import appConfig from './app.json';
import {
  selectActiveCategoryFilter,
  selectDisasterZones,
  selectIsEmergencyMode,
  selectIsSimulated,
  selectIsTracking,
  selectLocationError,
  selectPermissionState,
  selectReports,
  selectSelectedReportId,
  selectThemePreference,
  selectTrackingConfig,
  selectUserLocation,
  selectUserReports,
  useCivicStore,
} from './src/store/useCivicStore';
import type { UserReportUpdate } from './src/store/useCivicStore';
import { resolveThemeColors } from './src/theme/colors';
import {
  CivicReport,
  CommunityReport,
  ReportWithDistance,
} from './src/types/civic';
import {
  enrichAndSortReportsByDistance,
  evaluateDisasterGeofences,
} from './src/utils/spatial';

function formatLastUpdated(timestamp: number | undefined): string {
  if (!timestamp || !Number.isFinite(timestamp)) {
    return 'Belum ada pembaruan';
  }
  const date = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function CivicPulseScreen() {
  const systemColorScheme = useColorScheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const themePreference = useCivicStore(selectThemePreference);
  const toggleTheme = useCivicStore((state) => state.toggleTheme);

  const theme = useMemo(
    () => resolveThemeColors(themePreference, systemColorScheme),
    [themePreference, systemColorScheme]
  );

  const userLocation = useCivicStore(selectUserLocation);
  const permissionState = useCivicStore(selectPermissionState);
  const isTracking = useCivicStore(selectIsTracking);
  const isEmergencyMode = useCivicStore(selectIsEmergencyMode);
  const isSimulated = useCivicStore(selectIsSimulated);
  const trackingConfig = useCivicStore(selectTrackingConfig);
  const locationError = useCivicStore(selectLocationError);
  const reports = useCivicStore(selectReports);
  const userReports = useCivicStore(selectUserReports);
  const localNotifications = useCivicStore(
    (state) => state.localNotifications
  );
  const disasterZones = useCivicStore(selectDisasterZones);
  const selectedReportId = useCivicStore(selectSelectedReportId);
  const activeCategoryFilter = useCivicStore(selectActiveCategoryFilter);

  const toggleEmergencyMode = useCivicStore(
    (state) => state.toggleEmergencyMode
  );
  const selectReport = useCivicStore((state) => state.selectReport);
  const setCategoryFilter = useCivicStore((state) => state.setCategoryFilter);
  const setThemePreference = useCivicStore(
    (state) => state.setThemePreference
  );
  const upvoteReport = useCivicStore((state) => state.upvoteReport);
  const seedSimulatedDataNearUser = useCivicStore(
    (state) => state.seedSimulatedDataNearUser
  );
  const resetDemoData = useCivicStore((state) => state.resetDemoData);
  const addReport = useCivicStore((state) => state.addReport);
  const addLocalNotification = useCivicStore(
    (state) => state.addLocalNotification
  );
  const updateUserReport = useCivicStore((state) => state.updateUserReport);
  const removeUserReport = useCivicStore((state) => state.removeUserReport);
  const removeReportPhoto = useCivicStore((state) => state.removeReportPhoto);
  const {
    isOnline,
    feedStatus,
    publishLocalReport,
  } = useCommunityReportFeed();

  const {
    startTracking,
    stopTracking,
    refreshCurrentLocation,
  } = useLocationTracking();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInputValue, setSearchInputValue] = useState('');
  const [activeTab, setActiveTab] = useState<CivicPulseTab>('home');
  const [isMapModalVisible, setIsMapModalVisible] = useState(false);
  const [mapViewport, setMapViewport] = useState<CivicMapViewport | null>(null);
  const [mapCategoryFilter, setMapCategoryFilter] = useState<
    CivicReport['category'] | 'all'
  >('all');
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [reportCategory, setReportCategory] =
    useState<CivicReport['category']>('road_damage');
  const [detailReportId, setDetailReportId] = useState<string | null>(null);
  const [isVaultModalVisible, setIsVaultModalVisible] = useState(false);
  const [isNotificationsModalVisible, setIsNotificationsModalVisible] =
    useState(false);
  const [isResetActive, setIsResetActive] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittedLocalReportIdsRef = useRef(new Set<string>());
  const previousGeofenceStateRef = useRef<Map<string, boolean> | null>(null);
  const isFlexibleOrientation = isMapModalVisible || isReportModalVisible;

  useEffect(() => {
    let active = true;
    const applyOrientation = async () => {
      try {
        if (isFlexibleOrientation) {
          await ScreenOrientation.unlockAsync();
        } else {
          await ScreenOrientation.lockAsync(
            ScreenOrientation.OrientationLock.PORTRAIT_UP
          );
        }
      } catch (error) {
        if (active) {
          console.error('Unable to set the screen orientation.', error);
        }
      }
    };
    void applyOrientation();
    return () => {
      active = false;
    };
  }, [isFlexibleOrientation]);

  useEffect(() => {
    return () => {
      void ScreenOrientation.lockAsync(
        ScreenOrientation.OrientationLock.PORTRAIT_UP
      ).catch((error: unknown) => {
        console.error('Unable to restore portrait screen orientation.', error);
      });
    };
  }, []);

  useEffect(() => {
    userReports.forEach((report) => {
      if (submittedLocalReportIdsRef.current.has(report.id)) {
        return;
      }
      submittedLocalReportIdsRef.current.add(report.id);
      const communityReport: CommunityReport = {
        id: report.id,
        title: report.title,
        description: report.description,
        category: report.category,
        severity: report.severity,
        status: report.status,
        coordinate: report.coordinate,
        reportedAt: report.reportedAt,
      };
      publishLocalReport(communityReport);
    });
  }, [publishLocalReport, userReports]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
      if (resetBannerTimerRef.current) {
        clearTimeout(resetBannerTimerRef.current);
      }
    };
  }, []);

  const userCoords = userLocation?.coords ?? null;

  const sortedReports = useMemo(
    () => enrichAndSortReportsByDistance(userCoords, reports),
    [userCoords, reports]
  );

  const filteredReports = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return sortedReports.filter((report) => {
      const matchesCategory =
        activeCategoryFilter === 'all' ||
        report.category === activeCategoryFilter;
      if (!matchesCategory) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        report.title.toLowerCase().includes(normalizedQuery) ||
        report.address.toLowerCase().includes(normalizedQuery) ||
        report.description.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [activeCategoryFilter, searchQuery, sortedReports]);
  const userReportIds = useMemo(
    () => new Set(userReports.map((report) => report.id)),
    [userReports]
  );

  const geofenceAlerts = useMemo(() => {
    const referenceCoords = userCoords ?? DEFAULT_MAP_CENTER;
    return evaluateDisasterGeofences(referenceCoords, disasterZones);
  }, [disasterZones, userCoords]);

  useEffect(() => {
    if (!userCoords) {
      previousGeofenceStateRef.current = null;
      return;
    }

    const previousState = previousGeofenceStateRef.current;
    if (previousState) {
      geofenceAlerts.forEach((alert) => {
        const wasInside = previousState.get(alert.zone.id);
        if (wasInside === undefined || wasInside === alert.isInside) {
          return;
        }

        const entered = alert.isInside;
        addLocalNotification({
          kind: entered ? 'geofence_entered' : 'geofence_exited',
          title: entered ? 'Memasuki zona geofence' : 'Keluar dari zona geofence',
          message: `${entered ? 'Anda memasuki' : 'Anda keluar dari'} ${alert.zone.name}.`,
        });
      });
    }
    previousGeofenceStateRef.current = new Map(
      geofenceAlerts.map((alert) => [alert.zone.id, alert.isInside])
    );
  }, [addLocalNotification, geofenceAlerts, userCoords]);

  const insideZonesCount = useMemo(
    () => geofenceAlerts.filter((alert) => alert.isInside).length,
    [geofenceAlerts]
  );

  const mapReports = useMemo(
    () =>
      mapCategoryFilter === 'all'
        ? sortedReports
        : sortedReports.filter((report) => report.category === mapCategoryFilter),
    [mapCategoryFilter, sortedReports]
  );

  const selectedReport = useMemo(
    () =>
      sortedReports.find((report) => report.id === selectedReportId) ?? null,
    [selectedReportId, sortedReports]
  );
  const detailReport = useMemo(
    () =>
      sortedReports.find((report) => report.id === detailReportId) ?? null,
    [detailReportId, sortedReports]
  );

  const handleToggleTheme = useCallback(() => {
    toggleTheme(theme.mode);
  }, [theme.mode, toggleTheme]);

  const handleToggleTracking = useCallback(() => {
    if (isTracking) {
      stopTracking();
    } else {
      void startTracking();
    }
  }, [isTracking, startTracking, stopTracking]);

  const handleSimulateNearby = useCallback(() => {
    if (isTracking) {
      stopTracking();
    }
    seedSimulatedDataNearUser(userCoords ?? DEFAULT_MAP_CENTER);
  }, [isTracking, seedSimulatedDataNearUser, stopTracking, userCoords]);

  const handleReset = useCallback(() => {
    resetDemoData();
    setIsResetActive(true);
    setResetMessage(
      'Data contoh dikembalikan; laporan Anda tetap tersimpan.'
    );
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
    }
    if (resetBannerTimerRef.current) {
      clearTimeout(resetBannerTimerRef.current);
    }
    resetTimerRef.current = setTimeout(() => {
      setIsResetActive(false);
    }, 1200);
    resetBannerTimerRef.current = setTimeout(() => {
      setResetMessage(null);
    }, 3000);
  }, [resetDemoData]);

  const handleSearchQueryChange = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  const handleSearchTextChange = useCallback((query: string) => {
    setSearchInputValue(query);
  }, []);

  const handleOpenReportModal = useCallback(
    (category: CivicReport['category'] = 'road_damage') => {
      setReportCategory(category);
      setIsReportModalVisible(true);
    },
    []
  );

  const handleSelectTab = useCallback((tab: CivicPulseTab) => {
    setActiveTab(tab);
  }, []);

  const handleOpenMapModal = useCallback(() => {
    setIsMapModalVisible(true);
  }, []);

  const handleOpenNotifications = useCallback(() => {
    setIsNotificationsModalVisible(true);
  }, []);

  const handleOpenVaultModal = useCallback(() => {
    setIsVaultModalVisible(true);
  }, []);

  const handleCloseMapModal = useCallback(() => {
    setIsMapModalVisible(false);
  }, []);

  const handleMapViewportChange = useCallback((viewport: CivicMapViewport) => {
    setMapViewport(viewport);
  }, []);

  const handleCloseReportModal = useCallback(() => {
    setIsReportModalVisible(false);
  }, []);

  const handleCloseVaultModal = useCallback(() => {
    setIsVaultModalVisible(false);
  }, []);

  const handleCloseNotifications = useCallback(() => {
    setIsNotificationsModalVisible(false);
  }, []);

  const handleViewAllReports = useCallback(() => {
    setCategoryFilter('all');
    setSearchQuery('');
    setSearchInputValue('');
    setActiveTab('reports');
  }, [setCategoryFilter]);

  const handleSaveReport = useCallback(
    (report: CivicReport) => {
      addReport(report);
      addLocalNotification({
        kind: 'report_saved',
        title: 'Laporan tersimpan',
        message: `"${report.title}" tersimpan di perangkat ini.`,
      });
      setCategoryFilter('all');
      setSearchQuery('');
      setSearchInputValue('');
      selectReport(report.id);
      setIsReportModalVisible(false);
    },
    [addLocalNotification, addReport, selectReport, setCategoryFilter]
  );

  const handlePhotoDeleted = useCallback(
    (photoUri: string) => {
      removeReportPhoto(photoUri);
    },
    [removeReportPhoto]
  );

  const handleOpenReportDetails = useCallback(
    (reportId: string) => {
      selectReport(reportId);
      setDetailReportId(reportId);
    },
    [selectReport]
  );

  const handleCloseReportDetails = useCallback(() => {
    setDetailReportId(null);
  }, []);

  const handleSaveUserReport = useCallback(
    (reportId: string, updates: UserReportUpdate) =>
      updateUserReport(reportId, updates),
    [updateUserReport]
  );

  const handleConfirmedUserReportDeletion = useCallback(
    async (reportId: string) => {
      const report = userReports.find((item) => item.id === reportId);
      if (!report) {
        return;
      }

      setDetailReportId(null);
      removeUserReport(reportId);
      if (!report.photoUri) {
        return;
      }

      try {
        const fileName = report.photoUri.split('/').pop();
        if (!report.photoUri.includes('/vault/') || !fileName) {
          throw new Error('The report photo is not a valid Vault file.');
        }
        await deleteVaultPhoto(fileName);
      } catch (error) {
        console.error('Unable to delete the photo linked to a report.', error);
        Alert.alert(
          'Laporan dihapus',
          'Foto terkait tidak dapat dihapus dari Document Vault. Anda dapat menghapusnya secara manual melalui Vault.'
        );
      }
    },
    [removeUserReport, userReports]
  );

  const handleRequestUserReportDeletion = useCallback(
    (reportId: string) => {
      if (!userReports.some((report) => report.id === reportId)) {
        return;
      }
      Alert.alert(
        'Hapus laporan?',
        'Laporan ini akan dihapus. Foto terkait juga akan dihapus dari Document Vault.',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Hapus',
            style: 'destructive',
            onPress: () => void handleConfirmedUserReportDeletion(reportId),
          },
        ]
      );
    },
    [handleConfirmedUserReportDeletion, userReports]
  );

  const handleClearSelection = useCallback(() => {
    selectReport(null);
  }, [selectReport]);

  const renderReportItem = useCallback<ListRenderItem<ReportWithDistance>>(
    ({ item }) => (
      <ReportCard
        report={item}
        isSelected={item.id === selectedReportId}
        onOpenDetails={handleOpenReportDetails}
        onUpvote={upvoteReport}
        theme={theme}
      />
    ),
    [
      handleOpenReportDetails,
      selectedReportId,
      theme,
      upvoteReport,
    ]
  );

  const keyExtractor = useCallback(
    (item: ReportWithDistance) => item.id,
    []
  );

  const selectedReportBanner = useMemo(
    () =>
      selectedReport ? (
        <View
          testID="selected-report-banner"
          style={[
            styles.selectedBanner,
            {
              backgroundColor: theme.accentSoft,
              borderColor: theme.accent,
            },
          ]}
        >
          <Text
            style={[styles.selectedBannerText, { color: theme.accentText }]}
            numberOfLines={1}
          >
            Terpilih: {selectedReport.title}
          </Text>
          <Pressable
            testID="clear-selection-button"
            onPress={handleClearSelection}
            style={({ pressed }) => [
              styles.clearSelectionButton,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Tutup pilihan laporan"
            accessibilityState={{ disabled: false }}
          >
            <Text
              style={[styles.clearSelectionText, { color: theme.accentText }]}
            >
              Tutup
            </Text>
          </Pressable>
        </View>
      ) : null,
    [handleClearSelection, selectedReport, theme]
  );

  const homeContent = useMemo(
    () => (
      <View testID="home-dashboard" style={styles.homeContent}>
        <HomeOverview
          theme={theme}
          reports={sortedReports}
          userCoords={userCoords}
          zoneCount={disasterZones.length}
          trackingConfig={trackingConfig}
          isTracking={isTracking}
          isMapModalVisible={isMapModalVisible}
          onCreateReport={handleOpenReportModal}
          onViewAllReports={handleViewAllReports}
          onOpenMap={handleOpenMapModal}
          onOpenReport={handleOpenReportDetails}
        />

        <View testID="toolbar-row" style={styles.toolbarRow}>
          <Pressable
            testID="tracking-toggle-button"
            onPress={handleToggleTracking}
            style={({ pressed }) => [
              styles.toolbarButton,
              {
                backgroundColor: isTracking
                  ? theme.activeGreen
                  : theme.inactiveButtonBg,
                borderColor: isTracking
                  ? theme.activeGreenBorder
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
              color={
                isTracking ? theme.activeGreenText : theme.inactiveButtonText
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
                  color: isTracking
                    ? theme.activeGreenText
                    : theme.inactiveButtonText,
                },
              ]}
            >
              {isTracking ? 'Hentikan GPS' : 'Lacak GPS'}
            </Text>
          </Pressable>

          <Pressable
            testID="simulate-nearby-button"
            onPress={handleSimulateNearby}
            style={({ pressed }) => [
              styles.toolbarButton,
              {
                backgroundColor: isSimulated
                  ? theme.activeGreen
                  : theme.inactiveButtonBg,
                borderColor: isSimulated
                  ? theme.activeGreenBorder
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
              color={
                isSimulated ? theme.activeGreenText : theme.inactiveButtonText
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
                  color: isSimulated
                    ? theme.activeGreenText
                    : theme.inactiveButtonText,
                },
              ]}
            >
              Simulasi Sekitar
            </Text>
          </Pressable>

          <Pressable
            testID="reset-data-button"
            onPress={handleReset}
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
                isResetActive
                  ? theme.activeGreenText
                  : theme.inactiveButtonText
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
            <Ionicons name="checkmark-circle" size={16} color={theme.accent} />
            <Text style={[styles.infoText, { color: theme.safeText }]}>
              {resetMessage}
            </Text>
          </View>
        ) : null}

        <View
          testID="gps-status-card"
          style={[
            styles.gpsStatusCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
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
                        ? theme.activeGreen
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
            Update terakhir: {formatLastUpdated(userLocation?.timestamp)}
          </Text>
          <Text
            testID="permission-status-label"
            style={[styles.gpsMetaText, { color: theme.textMuted }]}
          >
            Izin GPS: {permissionState}
          </Text>
        </View>

        {locationError ? (
          <View
            testID="location-error-banner"
            style={[
              styles.errorBanner,
              {
                backgroundColor: theme.dangerBg,
                borderColor: theme.dangerBorder,
              },
            ]}
          >
            <Ionicons name="alert-circle" size={16} color={theme.dangerText} />
            <Text style={[styles.errorText, { color: theme.dangerText }]}>
              {locationError}
            </Text>
          </View>
        ) : null}

        <GeofenceBanner
          primaryAlert={geofenceAlerts[0] ?? null}
          insideCount={insideZonesCount}
          theme={theme}
        />

        {selectedReportBanner}
      </View>
    ),
    [
      disasterZones,
      geofenceAlerts,
      handleOpenReportModal,
      handleOpenMapModal,
      handleOpenReportDetails,
      handleReset,
      handleSimulateNearby,
      handleToggleTracking,
      handleViewAllReports,
      insideZonesCount,
      isResetActive,
      isSimulated,
      isTracking,
      isMapModalVisible,
      locationError,
      resetMessage,
      selectedReportBanner,
      sortedReports,
      theme,
      trackingConfig,
      userCoords,
      userLocation?.timestamp,
    ]
  );

  const reportListHeader = useMemo(
    () => (
      <View style={styles.reportListHeader}>
        <View
          testID="connectivity-status"
          accessibilityRole="text"
          accessibilityLabel={
            isOnline === false
              ? 'Offline · laporan lokal tetap tersedia'
              : isOnline === null
                ? 'Memeriksa koneksi...'
                : feedStatus === 'connected'
                  ? 'Online · feed komunitas tersambung'
                  : feedStatus === 'retrying'
                    ? 'Online · mencoba menyambungkan feed komunitas'
                    : feedStatus === 'local-only'
                      ? 'Online · hanya data lokal'
                      : 'Online · menyambungkan feed komunitas'
          }
          style={styles.connectivityRow}
        >
          <View
            style={[
              styles.connectivityChip,
              {
                backgroundColor:
                  isOnline === false ? theme.warningBg : theme.safeBg,
                borderColor:
                  isOnline === false ? theme.warningBorder : theme.safeBorder,
              },
            ]}
          >
            <Ionicons
              name={
                isOnline === false
                  ? 'cloud-offline-outline'
                  : isOnline === true
                    ? 'cloud-done-outline'
                    : 'cloud-outline'
              }
              size={14}
              color={
                isOnline === false ? theme.warningText : theme.safeText
              }
            />
            <Text
              style={[
                styles.connectivityChipText,
                {
                  color:
                    isOnline === false ? theme.warningText : theme.safeText,
                },
              ]}
            >
              {isOnline === false
                ? 'Offline'
                : isOnline === true
                  ? 'Online'
                  : 'Memeriksa'}
            </Text>
          </View>
          <Text
            style={[styles.connectivityText, { color: theme.textSecondary }]}
          >
            {isOnline === false
              ? 'Laporan lokal tetap tersedia'
              : isOnline === null
                ? 'Memeriksa koneksi...'
                : feedStatus === 'connected'
                  ? 'Feed komunitas tersambung'
                  : feedStatus === 'retrying'
                    ? 'Mencoba menyambungkan feed komunitas'
                    : feedStatus === 'local-only'
                      ? 'Menggunakan data lokal'
                      : 'Menyambungkan feed komunitas'}
          </Text>
        </View>
        <CategoryFilterBar
          activeCategory={activeCategoryFilter}
          searchValue={searchInputValue}
          onSelectCategory={setCategoryFilter}
          onSearchTextChange={handleSearchTextChange}
          onSearchQueryChange={handleSearchQueryChange}
          theme={theme}
        />
        {selectedReportBanner}
        <View style={styles.sectionTitleRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Laporan Infrastruktur ({filteredReports.length})
          </Text>
        </View>
      </View>
    ),
    [
      activeCategoryFilter,
      feedStatus,
      filteredReports.length,
      handleSearchQueryChange,
      handleSearchTextChange,
      isOnline,
      searchInputValue,
      selectedReportBanner,
      setCategoryFilter,
      theme,
    ]
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
      testID="civic-pulse-root"
    >
      <StatusBar style={theme.statusBarStyle} />
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
          isLandscape && styles.headerLandscape,
        ]}
      >
        <View style={styles.headerTextGroup}>
          <View
            style={[styles.headerLogo, { backgroundColor: theme.accentSoft }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Ionicons name="pulse-outline" size={20} color={theme.accentText} />
          </View>
          <View style={styles.headerTitleGroup}>
            <Text style={[styles.appTitle, { color: theme.text }]}>
              Civic Pulse
            </Text>
            <Text style={[styles.appSubtitle, { color: theme.textMuted }]}>
              Lapor. Peduli. Bersama.
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            testID="open-local-notifications"
            onPress={handleOpenNotifications}
            style={({ pressed }) => [
              styles.themeToggleButton,
              {
                backgroundColor: theme.surfaceMuted,
                borderColor: theme.border,
              },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Buka peringatan lokal"
          >
            <Ionicons
              name="notifications-outline"
              size={18}
              color={theme.text}
            />
          </Pressable>

          <Pressable
            testID="theme-toggle-button"
            onPress={handleToggleTheme}
            style={({ pressed }) => [
              styles.themeToggleButton,
              {
                backgroundColor: theme.surfaceMuted,
                borderColor: theme.border,
              },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              theme.mode === 'dark'
                ? 'Ganti ke mode terang'
                : 'Ganti ke mode gelap'
            }
            accessibilityState={{ selected: theme.mode === 'dark' }}
          >
            <Ionicons
              name={theme.mode === 'dark' ? 'moon' : 'sunny'}
              size={18}
              color={theme.mode === 'dark' ? theme.warningBorder : theme.text}
            />
          </Pressable>

          <Pressable
            testID="emergency-mode-button"
            onPress={toggleEmergencyMode}
            style={({ pressed }) => [
              styles.emergencyButton,
              {
                backgroundColor: isEmergencyMode
                  ? theme.dangerSolid
                  : theme.dangerBg,
                borderColor: isEmergencyMode
                  ? theme.dangerSolid
                  : theme.dangerBorder,
              },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              isEmergencyMode
                ? 'Nonaktifkan mode darurat'
                : 'Aktifkan mode darurat'
            }
            accessibilityState={{ selected: isEmergencyMode }}
          >
            <Ionicons
              name="warning-outline"
              size={15}
              color={isEmergencyMode ? theme.dangerSolidText : theme.dangerText}
            />
            <Text
              style={[
                styles.emergencyButtonText,
                {
                  color: isEmergencyMode
                    ? theme.dangerSolidText
                    : theme.dangerText,
                },
              ]}
            >
              {isEmergencyMode ? 'Darurat Aktif' : 'Mode Darurat'}
            </Text>
          </Pressable>
        </View>
      </View>

      {activeTab === 'home' ? (
        <ScrollView
          testID="home-screen"
          style={styles.contentPanel}
          contentContainerStyle={styles.homeScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {homeContent}
        </ScrollView>
      ) : activeTab === 'reports' ? (
        <FlatList
          testID="reports-list"
          data={filteredReports}
          renderItem={renderReportItem}
          keyExtractor={keyExtractor}
          ListHeaderComponent={reportListHeader}
          ListEmptyComponent={
            <View testID="empty-reports-state" style={styles.emptyState}>
              <Ionicons
                name="folder-open-outline"
                size={28}
                color={theme.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                Tidak ada laporan yang cocok
              </Text>
              <Text style={[styles.emptySubtitle, { color: theme.textMuted }]}>
                Ubah filter kategori atau kata kunci pencarian.
              </Text>
            </View>
          }
          contentContainerStyle={styles.listContent}
          initialNumToRender={10}
          showsVerticalScrollIndicator={false}
        />
      ) : activeTab === 'profile' ? (
        <ProfileTab
          theme={theme}
          themePreference={themePreference}
          version={appConfig.expo.version}
          onThemePreferenceChange={setThemePreference}
        />
      ) : (
        <NavigationTabPlaceholder
          theme={theme}
          onOpenVault={handleOpenVaultModal}
        />
      )}
      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        theme={theme}
      />
      <Pressable
        testID="floating-report-button"
        onPress={() => handleOpenReportModal()}
        style={({ pressed }) => [
          styles.floatingReportButton,
          { backgroundColor: theme.accent },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Buat laporan baru"
        accessibilityHint="Membuka kamera dan meminta izin saat diperlukan."
      >
        <Ionicons name="add" size={22} color="#FFFFFF" />
        <Text style={styles.floatingReportText}>+ Lapor</Text>
      </Pressable>
      <ReportCreationModal
        visible={isReportModalVisible}
        theme={theme}
        initialCategory={reportCategory}
        refreshCurrentLocation={refreshCurrentLocation}
        onClose={handleCloseReportModal}
        onSave={handleSaveReport}
      />
      <DocumentVaultModal
        visible={isVaultModalVisible}
        theme={theme}
        onClose={handleCloseVaultModal}
        onPhotoDeleted={handlePhotoDeleted}
      />
      <LocalNotificationModal
        visible={isNotificationsModalVisible}
        notifications={localNotifications}
        theme={theme}
        onClose={handleCloseNotifications}
      />
      <ReportDetailModal
        report={detailReport}
        isUserReport={detailReport ? userReportIds.has(detailReport.id) : false}
        theme={theme}
        onClose={handleCloseReportDetails}
        onSave={handleSaveUserReport}
        onRequestDelete={handleRequestUserReportDeletion}
      />
      <CivicMapModal
        visible={isMapModalVisible}
        onClose={handleCloseMapModal}
        userCoords={userCoords}
        reports={mapReports}
        zones={disasterZones}
        selectedReportId={selectedReportId}
        trackingConfig={trackingConfig}
        isTracking={isTracking}
        viewport={mapViewport}
        onViewportChange={handleMapViewportChange}
        isSimulated={isSimulated}
        onSelectReport={selectReport}
        categoryFilter={mapCategoryFilter}
        onCategoryFilterChange={setMapCategoryFilter}
        theme={theme}
      />
    </SafeAreaView>
  );
}

interface NavigationTabPlaceholderProps {
  theme: ReturnType<typeof resolveThemeColors>;
  onOpenVault: () => void;
}

const NavigationTabPlaceholder = React.memo(
  function NavigationTabPlaceholder({
    theme,
    onOpenVault,
  }: NavigationTabPlaceholderProps) {
    return (
      <View
        testID="tab-placeholder-documents"
        style={styles.tabPlaceholder}
      >
        <View
          style={[
            styles.tabPlaceholderCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Ionicons name="folder-open-outline" size={34} color={theme.accent} />
          <Text style={[styles.tabPlaceholderTitle, { color: theme.text }]}>
            Dokumen
          </Text>
          <Text
            style={[
              styles.tabPlaceholderDescription,
              { color: theme.textSecondary },
            ]}
          >
            Foto laporan tetap tersimpan di Document Vault pada perangkat ini.
          </Text>
          <Pressable
            testID="open-vault-from-documents-tab"
            onPress={onOpenVault}
            style={({ pressed }) => [
              styles.tabPlaceholderButton,
              { backgroundColor: theme.accent },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Buka Document Vault"
          >
            <Text style={styles.tabPlaceholderButtonText}>
              Buka Document Vault
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }
);

export default function App() {
  return (
    <SafeAreaProvider>
      <HydratedCivicPulseScreen />
    </SafeAreaProvider>
  );
}

function HydratedCivicPulseScreen() {
  const hasHydrated = useCivicStore((state) => state.hasHydrated);
  return hasHydrated ? (
    <CivicPulseScreen />
  ) : (
    <View style={styles.hydrationScreen} testID="app-hydrating">
      {[0, 1, 2].map((item) => (
        <LoadingSkeleton
          key={item}
          testID={`hydration-skeleton-${item}`}
          color="#DCE5E1"
          style={styles.hydrationCard}
        >
          <View style={styles.hydrationLine} />
          <View style={[styles.hydrationLine, styles.hydrationLineShort]} />
        </LoadingSkeleton>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hydrationScreen: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
    gap: 12,
    backgroundColor: '#F4F7F5',
  },
  hydrationCard: {
    height: 96,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  hydrationLine: {
    height: 12,
    borderRadius: 6,
  },
  hydrationLineShort: {
    width: '55%',
  },
  headerLandscape: {
    paddingVertical: 6,
  },
  safeArea: {
    flex: 1,
  },
  contentPanel: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerTextGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  headerLogo: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  headerTitleGroup: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  appSubtitle: {
    fontSize: 12,
  },
  themeToggleButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
    gap: 5,
  },
  emergencyButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 96,
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  homeScrollContent: {
    flexGrow: 1,
    paddingBottom: 96,
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  homeContent: {
    paddingTop: 10,
  },
  reportListHeader: {
    paddingTop: 10,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 16,
    gap: 8,
  },
  reportActionsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 8,
    gap: 8,
  },
  reportActionButton: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    gap: 6,
  },
  reportActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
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
  connectivityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    gap: 10,
  },
  connectivityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 999,
    gap: 6,
  },
  connectivityChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  connectivityText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
  },
  floatingReportButton: {
    position: 'absolute',
    right: 18,
    bottom: 76,
    minHeight: 52,
    minWidth: 112,
    paddingHorizontal: 16,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    elevation: 5,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  floatingReportText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  tabPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  tabPlaceholderCard: {
    alignItems: 'center',
    padding: 24,
    borderWidth: 1,
    borderRadius: 20,
    gap: 12,
  },
  tabPlaceholderTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  tabPlaceholderDescription: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  tabPlaceholderButton: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderRadius: 12,
    marginTop: 4,
  },
  tabPlaceholderButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 10,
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
    marginTop: 10,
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
  simulationBadge: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  simulationBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  gpsMetaText: {
    fontSize: 11,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  selectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 10,
    paddingLeft: 12,
    paddingRight: 4,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  selectedBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  clearSelectionButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  clearSelectionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 14,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  emptySubtitle: {
    fontSize: 12,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },
});
