jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('../src/services/documentVault', () => ({
  listVaultPhotos: jest.fn().mockResolvedValue([]),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  INITIAL_CIVIC_REPORTS,
  INITIAL_DISASTER_ZONES,
} from '../src/data/mockCivicData';
import {
  DEFAULT_LOCAL_NOTIFICATION_PREFERENCES,
  selectActiveCategoryFilter,
  selectDisasterZones,
  selectIsEmergencyMode,
  selectIsSimulated,
  selectIsTracking,
  selectLocationError,
  selectPermissionState,
  selectReports,
  selectCommunityReports,
  selectSelectedReportId,
  selectThemePreference,
  selectTrackingConfig,
  selectUserReports,
  selectUserLocation,
  useCivicStore,
} from '../src/store/useCivicStore';
import { listVaultPhotos } from '../src/services/documentVault';
import {
  DARK_THEME,
  LIGHT_THEME,
  resolveThemeColors,
} from '../src/theme/colors';
import { CommunityReport, LocationTelemetry } from '../src/types/civic';

const resetStoreForTest = () => {
  useCivicStore.setState({
    userLocation: null,
    permissionState: 'undetermined',
    isTracking: false,
    isEmergencyMode: false,
    trackingConfig: {
      mode: 'stationary',
      distanceInterval: 25,
      timeInterval: 10000,
      label: 'Diam / Hemat Daya (25 m)',
    },
    locationError: null,
    reports: INITIAL_CIVIC_REPORTS,
    userReports: [],
    communityReports: [],
    disasterZones: INITIAL_DISASTER_ZONES,
    selectedReportId: null,
    activeCategoryFilter: 'all',
    isSimulated: false,
    themePreference: 'system',
    localNotifications: [],
    notificationPreferences: {
      ...DEFAULT_LOCAL_NOTIFICATION_PREFERENCES,
    },
    hasHydrated: true,
  });
};

describe('useCivicStore', () => {
  beforeEach(() => {
    resetStoreForTest();
    jest.mocked(listVaultPhotos).mockResolvedValue([]);
  });

  it('initializes with default telemetry, reports, and disaster zones', () => {
    const state = useCivicStore.getState();

    expect(selectUserLocation(state)).toBeNull();
    expect(selectPermissionState(state)).toBe('undetermined');
    expect(selectIsTracking(state)).toBe(false);
    expect(selectIsEmergencyMode(state)).toBe(false);
    expect(selectTrackingConfig(state).mode).toBe('stationary');
    expect(selectLocationError(state)).toBeNull();
    expect(selectReports(state)).toHaveLength(INITIAL_CIVIC_REPORTS.length);
    expect(selectDisasterZones(state)).toHaveLength(INITIAL_DISASTER_ZONES.length);
    expect(selectSelectedReportId(state)).toBeNull();
    expect(selectActiveCategoryFilter(state)).toBe('all');
  });

  it('updates userLocation, clears locationError, and adapts trackingConfig', () => {
    useCivicStore.getState().setLocationError('GPS timeout');
    expect(selectLocationError(useCivicStore.getState())).toBe('GPS timeout');

    const walkingTelemetry: LocationTelemetry = {
      coords: { latitude: -7.8104, longitude: 110.3219 },
      accuracy: 5,
      altitude: 120,
      speed: 1.5,
      heading: 90,
      timestamp: 1700000000000,
    };

    useCivicStore.getState().setUserLocation(walkingTelemetry);

    const state = useCivicStore.getState();
    expect(selectUserLocation(state)).toEqual(walkingTelemetry);
    expect(selectLocationError(state)).toBeNull();
    expect(selectTrackingConfig(state)).toEqual({
      mode: 'walking',
      distanceInterval: 10,
      timeInterval: 4000,
      label: 'Berjalan (10 m)',
    });
  });

  it('updates permissionState, tracking status, selectedReportId, and categoryFilter', () => {
    const store = useCivicStore.getState();
    store.setPermissionState('granted');
    store.setTrackingActive(true);
    store.selectReport('rep-002');
    store.setCategoryFilter('flooding');

    const state = useCivicStore.getState();
    expect(selectPermissionState(state)).toBe('granted');
    expect(selectIsTracking(state)).toBe(true);
    expect(selectSelectedReportId(state)).toBe('rep-002');
    expect(selectActiveCategoryFilter(state)).toBe('flooding');
  });

  it('toggles emergency mode and restores speed-based tracking config when disabled', () => {
    const transitTelemetry: LocationTelemetry = {
      coords: { latitude: -7.81, longitude: 110.32 },
      accuracy: 4,
      altitude: 100,
      speed: 8.5,
      heading: 180,
      timestamp: 1700000005000,
    };

    useCivicStore.getState().setUserLocation(transitTelemetry);
    expect(selectTrackingConfig(useCivicStore.getState()).mode).toBe('transit');

    useCivicStore.getState().toggleEmergencyMode();
    expect(selectIsEmergencyMode(useCivicStore.getState())).toBe(true);
    expect(selectTrackingConfig(useCivicStore.getState()).mode).toBe('emergency');

    useCivicStore.getState().toggleEmergencyMode();
    expect(selectIsEmergencyMode(useCivicStore.getState())).toBe(false);
    expect(selectTrackingConfig(useCivicStore.getState()).mode).toBe('transit');
  });

  it('increments upvotes immutably for matching reportId and ignores unknown ids', () => {
    const prevReports = selectReports(useCivicStore.getState());
    const targetBefore = prevReports.find((r) => r.id === 'rep-001')!;

    useCivicStore.getState().upvoteReport('rep-001');

    const nextReports = selectReports(useCivicStore.getState());
    const targetAfter = nextReports.find((r) => r.id === 'rep-001')!;

    expect(nextReports).not.toBe(prevReports);
    expect(targetAfter.upvotes).toBe(targetBefore.upvotes + 1);
    expect(targetBefore.upvotes).toBe(18);

    useCivicStore.getState().upvoteReport('non-existent-id');
    const afterUnknown = selectReports(useCivicStore.getState());
    expect(afterUnknown.find((r) => r.id === 'rep-001')!.upvotes).toBe(19);
  });

  it('adds a report immutably and exits simulation mode', () => {
    useCivicStore.getState().seedSimulatedDataNearUser({
      latitude: -6.9,
      longitude: 107.6,
    });
    const reportsBefore = selectReports(useCivicStore.getState());
    const newReport = {
      id: 'report-new',
      title: 'Kerusakan Jalan',
      description: 'Permukaan jalan rusak.',
      category: 'road_damage' as const,
      severity: 'low' as const,
      status: 'pending' as const,
      coordinate: { latitude: -7.8, longitude: 110.3 },
      address: '-7.80000, 110.30000',
      reportedAt: '2025-04-09T07:05:03.000Z',
      reporterName: 'Dian',
      upvotes: 0,
      photoUri: 'file:///documents/vault/report-new.jpg',
    };

    useCivicStore.getState().addReport(newReport);

    const nextState = useCivicStore.getState();
    expect(selectReports(nextState)).not.toBe(reportsBefore);
    expect(selectReports(nextState)[0]).toEqual(newReport);
    expect(selectIsSimulated(nextState)).toBe(false);
  });

  it('stores local notifications newest-first and keeps only the latest 50', async () => {
    for (let index = 0; index < 55; index += 1) {
      useCivicStore.getState().addLocalNotification({
        kind: 'report_saved',
        title: `Laporan ${index}`,
        message: 'Tersimpan di perangkat ini.',
      });
    }

    const notifications = useCivicStore.getState().localNotifications;
    expect(notifications).toHaveLength(50);
    expect(notifications[0].title).toBe('Laporan 54');
    expect(notifications[49].title).toBe('Laporan 5');
    expect(notifications[0].isRead).toBe(false);

    const persistedValue = await AsyncStorage.getItem('civic-pulse-store');
    expect(
      JSON.parse(persistedValue!).state.localNotifications
    ).toHaveLength(50);
  });

  it('persists read markers and per-kind notification preferences', async () => {
    useCivicStore.getState().addLocalNotification({
      kind: 'report_saved',
      title: 'Laporan tersimpan',
      message: 'Tersimpan di perangkat ini.',
    });
    useCivicStore.getState().markLocalNotificationsRead();
    useCivicStore
      .getState()
      .setLocalNotificationPreference('connection_offline', false);

    const state = useCivicStore.getState();
    expect(state.localNotifications[0].isRead).toBe(true);
    expect(state.notificationPreferences.connection_offline).toBe(false);

    const persistedValue = await AsyncStorage.getItem('civic-pulse-store');
    expect(JSON.parse(persistedValue!).state).toMatchObject({
      localNotifications: [{ isRead: true }],
      notificationPreferences: { connection_offline: false },
    });
  });

  it('honors disabled notification preferences when report status changes', () => {
    const report = {
      id: 'report-status-notification',
      title: 'Pohon tumbang',
      description: 'Pohon menutup jalan.',
      category: 'fallen_tree' as const,
      severity: 'medium' as const,
      status: 'pending' as const,
      coordinate: { latitude: -7.8, longitude: 110.3 },
      address: '-7.80000, 110.30000',
      reportedAt: '2026-12-24T06:00:00.000Z',
      reporterName: 'Pelapor',
      upvotes: 0,
    };
    useCivicStore.getState().addReport(report);
    useCivicStore
      .getState()
      .setLocalNotificationPreference('report_status_changed', false);

    useCivicStore.getState().updateUserReportStatus(report.id, 'resolved');
    expect(useCivicStore.getState().localNotifications).toHaveLength(0);

    useCivicStore
      .getState()
      .setLocalNotificationPreference('report_status_changed', true);
    useCivicStore.getState().updateUserReportStatus(report.id, 'pending');
    expect(useCivicStore.getState().localNotifications).toMatchObject([
      { kind: 'report_status_changed', isRead: false },
    ]);
  });

  it('persists reports using the newly supported local categories', async () => {
    const report = {
      id: 'user-report-landslide',
      title: 'Tanah longsor',
      description: 'Material menutup bahu jalan.',
      category: 'landslide' as const,
      severity: 'high' as const,
      status: 'pending' as const,
      coordinate: { latitude: -7.8, longitude: 110.3 },
      address: '-7.80000, 110.30000',
      reportedAt: '2026-12-24T06:00:00.000Z',
      reporterName: 'Pelapor',
      upvotes: 0,
    };

    useCivicStore.getState().addReport(report);

    const persistedValue = await AsyncStorage.getItem('civic-pulse-store');
    expect(JSON.parse(persistedValue!).state.userReports[0].category).toBe(
      'landslide'
    );
    expect(selectUserReports(useCivicStore.getState())[0].category).toBe(
      'landslide'
    );
  });

  it('persists user report status changes and keeps user reports on demo reset', async () => {
    const report = {
      id: 'user-report-status',
      title: 'Lampu jalan mati',
      description: 'Lampu di persimpangan tidak menyala.',
      category: 'streetlight_out' as const,
      severity: 'medium' as const,
      status: 'pending' as const,
      coordinate: { latitude: -7.8, longitude: 110.3 },
      address: '-7.80000, 110.30000',
      reportedAt: '2026-12-24T06:00:00.000Z',
      reporterName: 'Pelapor',
      upvotes: 0,
    };
    useCivicStore.getState().addReport(report);
    useCivicStore.getState().selectReport(report.id);
    useCivicStore.getState().updateUserReportStatus(report.id, 'resolved');

    expect(
      selectUserReports(useCivicStore.getState()).find(
        (item) => item.id === report.id
      )?.status
    ).toBe('resolved');
    expect(
      selectReports(useCivicStore.getState()).find(
        (item) => item.id === report.id
      )?.status
    ).toBe('resolved');

    const persistedValue = await AsyncStorage.getItem('civic-pulse-store');
    expect(
      JSON.parse(persistedValue!).state.userReports[0].status
    ).toBe('resolved');

    const initialReportStatus = INITIAL_CIVIC_REPORTS.find(
      (item) => item.id === 'rep-001'
    )?.status;
    useCivicStore.getState().updateUserReportStatus('rep-001', 'resolved');
    expect(
      selectReports(useCivicStore.getState()).find(
        (item) => item.id === 'rep-001'
      )?.status
    ).toBe(initialReportStatus);

    const demoReportsBefore = selectReports(useCivicStore.getState()).filter(
      (item) => INITIAL_CIVIC_REPORTS.some((demo) => demo.id === item.id)
    );
    useCivicStore.getState().removeUserReport('rep-001');
    expect(
      selectReports(useCivicStore.getState()).filter((item) =>
        INITIAL_CIVIC_REPORTS.some((demo) => demo.id === item.id)
      )
    ).toEqual(demoReportsBefore);

    useCivicStore.getState().resetDemoData();
    const state = useCivicStore.getState();
    expect(selectUserReports(state)).toMatchObject([
      { id: report.id, status: 'resolved' },
    ]);
    expect(selectReports(state).map((item) => item.id)).toContain(report.id);
    expect(selectReports(state).map((item) => item.id)).toContain('rep-001');
    expect(selectSelectedReportId(state)).toBeNull();
  });

  it('updates and persists editable user report fields but rejects demo or invalid edits', async () => {
    const report = {
      id: 'user-report-edit',
      title: 'Lampu jalan mati',
      description: 'Lampu tidak menyala.',
      category: 'streetlight_out' as const,
      severity: 'medium' as const,
      status: 'pending' as const,
      coordinate: { latitude: -7.8, longitude: 110.3 },
      address: '-7.80000, 110.30000',
      reportedAt: '2026-12-24T06:00:00.000Z',
      reporterName: 'Pelapor',
      upvotes: 0,
    };
    useCivicStore.getState().addReport(report);

    expect(
      useCivicStore.getState().updateUserReport(report.id, {
        category: 'flooding',
        description: 'Genangan menutupi jalan.',
        status: 'resolved',
      })
    ).toBe(true);
    expect(
      useCivicStore.getState().updateUserReport('rep-001', {
        category: 'flooding',
        description: 'Tidak boleh mengubah data contoh.',
        status: 'resolved',
      })
    ).toBe(false);
    expect(
      useCivicStore.getState().updateUserReport(report.id, {
        category: 'flooding',
        description: '   ',
        status: 'pending',
      })
    ).toBe(false);

    expect(
      selectUserReports(useCivicStore.getState())[0]
    ).toMatchObject({
      category: 'flooding',
      description: 'Genangan menutupi jalan.',
      status: 'resolved',
    });
    const persistedValue = await AsyncStorage.getItem('civic-pulse-store');
    expect(JSON.parse(persistedValue!).state.userReports[0]).toMatchObject({
      category: 'flooding',
      description: 'Genangan menutupi jalan.',
      status: 'resolved',
    });
  });

  it('removes only user reports and clears their selection', () => {
    const report = {
      id: 'user-report-delete',
      title: 'Saluran tersumbat',
      description: 'Saluran air tertutup sampah.',
      category: 'drainage_clog' as const,
      severity: 'low' as const,
      status: 'pending' as const,
      coordinate: { latitude: -7.8, longitude: 110.3 },
      address: '-7.80000, 110.30000',
      reportedAt: '2026-12-24T06:10:00.000Z',
      reporterName: 'Pelapor',
      upvotes: 0,
    };
    useCivicStore.getState().addReport(report);
    useCivicStore.getState().selectReport(report.id);

    useCivicStore.getState().removeUserReport(report.id);
    useCivicStore.getState().removeUserReport('rep-001');

    const state = useCivicStore.getState();
    expect(selectUserReports(state)).toHaveLength(0);
    expect(selectReports(state).map((item) => item.id)).not.toContain(report.id);
    expect(selectReports(state).map((item) => item.id)).toContain('rep-001');
    expect(selectSelectedReportId(state)).toBeNull();
  });

  it('seeds simulated data near user and resets demo data cleanly', () => {
    useCivicStore.getState().setCategoryFilter('flooding');
    useCivicStore
      .getState()
      .seedSimulatedDataNearUser({ latitude: -6.9, longitude: 107.6 });

    let state = useCivicStore.getState();
    expect(selectReports(state)).toHaveLength(3);
    expect(selectDisasterZones(state)).toHaveLength(2);
    expect(selectSelectedReportId(state)).toBe('sim-rep-001');
    expect(selectIsSimulated(state)).toBe(true);

    useCivicStore.getState().exitSimulationMode();
    state = useCivicStore.getState();
    expect(selectIsSimulated(state)).toBe(false);
    expect(selectReports(state)).toEqual(INITIAL_CIVIC_REPORTS);
    expect(selectDisasterZones(state)).toEqual(INITIAL_DISASTER_ZONES);
    expect(selectSelectedReportId(state)).toBeNull();

    useCivicStore
      .getState()
      .seedSimulatedDataNearUser({ latitude: -6.9, longitude: 107.6 });
    useCivicStore.getState().resetDemoData();

    state = useCivicStore.getState();
    expect(selectReports(state)).toEqual(INITIAL_CIVIC_REPORTS);
    expect(selectDisasterZones(state)).toEqual(INITIAL_DISASTER_ZONES);
    expect(selectSelectedReportId(state)).toBeNull();
    expect(selectActiveCategoryFilter(state)).toBe('all');
    expect(selectIsSimulated(state)).toBe(false);
  });

  it('stores themePreference and resolves light/dark theme tokens with manual override', () => {
    expect(selectThemePreference(useCivicStore.getState())).toBe('system');
    expect(resolveThemeColors('system', 'dark')).toBe(DARK_THEME);
    expect(resolveThemeColors('system', 'light')).toBe(LIGHT_THEME);
    expect(resolveThemeColors('system', null)).toBe(LIGHT_THEME);

    useCivicStore.getState().toggleTheme('light');
    expect(selectThemePreference(useCivicStore.getState())).toBe('dark');
    expect(resolveThemeColors('dark', 'light')).toBe(DARK_THEME);

    useCivicStore.getState().setThemePreference('light');
    expect(selectThemePreference(useCivicStore.getState())).toBe('light');
    expect(resolveThemeColors('light', 'dark')).toBe(LIGHT_THEME);

    useCivicStore.getState().toggleTheme('dark');
    expect(selectThemePreference(useCivicStore.getState())).toBe('light');
  });

  it('persists only the selected theme preference to AsyncStorage', async () => {
    useCivicStore.getState().setThemePreference('dark');

    const persistedValue = await AsyncStorage.getItem('civic-pulse-store');
    expect(persistedValue).not.toBeNull();
    expect(JSON.parse(persistedValue!).state).toMatchObject({
      themePreference: 'dark',
      userReports: [],
    });
  });

  it('persists created report metadata without reporter identity', async () => {
    const report = {
      id: 'user-report-persisted',
      title: 'Kerusakan Jalan',
      description: 'Aspal berlubang.',
      category: 'road_damage' as const,
      severity: 'low' as const,
      status: 'pending' as const,
      coordinate: { latitude: -7.8, longitude: 110.3 },
      address: '-7.80000, 110.30000',
      locationName: 'Jalan Malioboro\nKecamatan Gondokusuman',
      reportedAt: '2026-12-24T05:00:00.000Z',
      reporterName: 'Nama Rahasia',
      upvotes: 0,
      photoUri: 'file:///documents/vault/report-user-report-persisted.jpg',
    };

    useCivicStore.getState().addReport(report);

    const persistedValue = await AsyncStorage.getItem('civic-pulse-store');
    const persisted = JSON.parse(persistedValue!).state;
    expect(persisted.userReports).toEqual([
      {
        id: report.id,
        title: report.title,
        description: report.description,
        category: report.category,
        severity: report.severity,
        status: report.status,
        coordinate: report.coordinate,
        address: report.address,
        locationName: report.locationName,
        reportedAt: report.reportedAt,
        upvotes: 0,
        photoUri: report.photoUri,
      },
    ]);
    expect(persistedValue).not.toContain('Nama Rahasia');
    expect(persisted.userReports[0]).not.toHaveProperty('reporterName');
    expect(selectUserReports(useCivicStore.getState())).toHaveLength(1);
  });

  it('persists community feed cache without identity or photo fields', async () => {
    const report: CommunityReport = {
      id: 'community-report-cache',
      title: 'Drainase tersumbat',
      description: 'Air menggenang di sisi jalan.',
      category: 'drainage_clog',
      severity: 'medium',
      status: 'pending',
      coordinate: { latitude: -7.8, longitude: 110.3 },
      reportedAt: '2026-12-24T06:00:00.000Z',
    };

    useCivicStore.getState().mergeCommunityReports([report]);

    expect(selectCommunityReports(useCivicStore.getState())).toMatchObject([
      {
        ...report,
        address: '-7.80000, 110.30000',
        reporterName: 'Komunitas',
        upvotes: 0,
      },
    ]);
    expect(
      useCivicStore.getState().reports.find((item) => item.id === report.id)
    ).toMatchObject({
      ...report,
      reporterName: 'Komunitas',
    });

    const persistedValue = await AsyncStorage.getItem('civic-pulse-store');
    const persistedCommunityReports = JSON.parse(persistedValue!).state
      .communityReports;
    expect(persistedCommunityReports).toEqual([report]);
    expect(persistedValue).not.toContain('reporterName');
    expect(persistedValue).not.toContain('photoUri');

    useCivicStore.getState().resetDemoData();
    expect(
      selectCommunityReports(useCivicStore.getState()).map((item) => item.id)
    ).toContain(report.id);
  });

  it('rehydrates user reports and clears references to missing vault photos', async () => {
    const availablePhotoUri =
      'file:///documents/vault/report-photo-available.jpg';
    const storedReports = [
      {
        id: 'report-photo-missing',
        title: 'Kerusakan Jalan',
        description: 'Foto telah dihapus dari Vault.',
        category: 'road_damage',
        severity: 'low',
        status: 'pending',
        coordinate: { latitude: -7.8, longitude: 110.3 },
        address: '-7.80000, 110.30000',
        locationName: 'Jalan Malioboro\nKecamatan Gondokusuman',
        reportedAt: '2026-12-24T05:00:00.000Z',
        upvotes: 0,
        photoUri: 'file:///documents/vault/report-photo-missing.jpg',
        reporterName: 'Identitas lama tidak boleh dipulihkan',
      },
      {
        id: 'report-photo-available',
        title: 'Banjir',
        description: 'Foto masih ada.',
        category: 'flooding',
        severity: 'low',
        status: 'pending',
        coordinate: { latitude: -7.81, longitude: 110.31 },
        address: '-7.81000, 110.31000',
        reportedAt: '2026-12-24T05:10:00.000Z',
        upvotes: 0,
        photoUri: availablePhotoUri,
      },
    ];
    jest.mocked(listVaultPhotos).mockResolvedValue([
      { name: 'report-photo-available.jpg', uri: availablePhotoUri, size: 128 },
    ]);
    useCivicStore.setState({
      hasHydrated: false,
      userReports: [],
      reports: INITIAL_CIVIC_REPORTS,
    });
    await AsyncStorage.setItem(
      'civic-pulse-store',
      JSON.stringify({
        state: { themePreference: 'dark', userReports: storedReports },
        version: 0,
      })
    );

    const hydrated = new Promise<void>((resolve) => {
      const unsubscribe = useCivicStore.subscribe((state) => {
        if (state.hasHydrated) {
          unsubscribe();
          resolve();
        }
      });
    });
    await useCivicStore.persist.rehydrate();
    await hydrated;

    const state = useCivicStore.getState();
    expect(selectThemePreference(state)).toBe('dark');
    expect(selectUserReports(state)).toHaveLength(2);
    expect(selectUserReports(state)[0]).toMatchObject({
      id: 'report-photo-missing',
      reporterName: 'Pelapor',
      photoUri: undefined,
      locationName: 'Jalan Malioboro\nKecamatan Gondokusuman',
    });
    expect(selectUserReports(state)[1]).toMatchObject({
      id: 'report-photo-available',
      reporterName: 'Pelapor',
      photoUri: availablePhotoUri,
    });
    expect(selectReports(state).map((report) => report.id)).toContain(
      'report-photo-missing'
    );
    expect(selectReports(state).map((report) => report.id)).toContain(
      'report-photo-available'
    );
  });
});
