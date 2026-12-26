jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    addEventListener: jest.fn(),
    fetch: jest.fn(),
  },
}));

jest.mock('expo-screen-orientation', () => ({
  OrientationLock: { PORTRAIT_UP: 'PORTRAIT_UP' },
  lockAsync: jest.fn().mockResolvedValue(undefined),
  unlockAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('expo-linear-gradient', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  return {
    LinearGradient: ({
      colors: _colors,
      start: _start,
      end: _end,
      ...props
    }: {
      colors: string[];
      start?: object;
      end?: object;
      [key: string]: unknown;
    }) => ReactLib.createElement(View, props),
  };
});

jest.mock('react-native-reanimated', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const AnimatedView = ({
    entering: _entering,
    ...props
  }: {
    entering?: unknown;
    [key: string]: unknown;
  }) => ReactLib.createElement(View, props);
  const transition = { duration: () => transition };
  return {
    __esModule: true,
    default: { View: AnimatedView },
    FadeIn: transition,
    FadeInDown: transition,
    cancelAnimation: jest.fn(),
    useAnimatedStyle: (factory: () => object) => factory(),
    useSharedValue: (value: number) => ({ value }),
    withRepeat: (animation: number) => animation,
    withTiming: (value: number) => value,
  };
});

jest.mock('../src/services/reportFeed', () => ({
  createConfiguredReportFeed: jest.fn(() => null),
}));

const mockResolveLocationName = jest.fn();

jest.mock('../src/services/reverseGeocoding', () => ({
  lookupLocationName: (...args: unknown[]) =>
    mockResolveLocationName(...args),
}));

const mockDeleteVaultPhoto = jest.fn().mockResolvedValue(undefined);
const mockDeleteVaultDocument = jest.fn().mockResolvedValue(undefined);
const mockImportVaultDocument = jest.fn();
const mockListVaultDocuments = jest.fn().mockResolvedValue([]);
const mockGetDocumentAsync = jest.fn();

jest.mock('../src/services/documentVault', () => ({
  listVaultPhotos: jest.fn().mockResolvedValue([]),
  listVaultDocuments: (...args: unknown[]) => mockListVaultDocuments(...args),
  importVaultDocument: (...args: unknown[]) =>
    mockImportVaultDocument(...args),
  deleteVaultDocument: (...args: unknown[]) =>
    mockDeleteVaultDocument(...args),
  deleteVaultPhoto: (...args: unknown[]) => mockDeleteVaultPhoto(...args),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: (...args: unknown[]) => mockGetDocumentAsync(...args),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import React from 'react';
import * as ReactNative from 'react-native';
import { StyleSheet } from 'react-native';
import App from '../App';
import projectConfig from '../app.json';
import {
  INITIAL_CIVIC_REPORTS,
  INITIAL_DISASTER_ZONES,
} from '../src/data/mockCivicData';
import {
  createConfiguredReportFeed,
  type ReportFeedConnectionStatus,
  type ReportFeedService,
} from '../src/services/reportFeed';
import {
  DEFAULT_LOCAL_NOTIFICATION_PREFERENCES,
  useCivicStore,
} from '../src/store/useCivicStore';
import { DARK_THEME, LIGHT_THEME } from '../src/theme/colors';
import type { CivicReport } from '../src/types/civic';
import type { VaultDocument } from '../src/services/documentVault';

const mockWebViewInjectJavaScript = jest.fn();
let mockWebViewOnMessage:
  | ((event: { nativeEvent: { data: string } }) => void)
  | null = null;

jest.mock('expo-asset', () => {
  const assets = [
    { localUri: 'file:///bundled-leaflet.js' },
    { localUri: 'file:///bundled-leaflet.css' },
  ];
  return {
    useAssets: () => [assets, undefined],
  };
});

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => ({
    text: () =>
      Promise.resolve(
        uri.endsWith('.js')
          ? '/* bundled Leaflet JavaScript */'
          : '/* bundled Leaflet CSS */'
      ),
  })),
}));

jest.mock('../assets/leaflet/leaflet.js.txt', () => 1);
jest.mock('../assets/leaflet/leaflet.css.txt', () => 2);

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default
);

jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  return {
    Ionicons: ({ name }: { name: string }) => <Text>{name}</Text>,
  };
});

jest.mock('react-native-webview', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const MockWebView = ReactLib.forwardRef(
    (
      props: {
        testID?: string;
        source?: { html?: string };
        userAgent?: string;
        scrollEnabled?: boolean;
        onMessage?: (event: { nativeEvent: { data: string } }) => void;
      },
      ref: React.ForwardedRef<{ injectJavaScript: (script: string) => void }>
    ) => {
      ReactLib.useImperativeHandle(
        ref,
        () => ({ injectJavaScript: mockWebViewInjectJavaScript }),
        []
      );
      ReactLib.useEffect(() => {
        const onMessage = props.onMessage ?? null;
        mockWebViewOnMessage = onMessage;
        onMessage?.({
          nativeEvent: {
            data: JSON.stringify({
              type: 'map-ready',
              center: { latitude: -7.8014, longitude: 110.3647 },
              zoom: 13,
            }),
          },
        });
        return () => {
          if (mockWebViewOnMessage === onMessage) {
            mockWebViewOnMessage = null;
          }
        };
      }, [props.onMessage]);
      return (
        <View
          testID={props.testID}
          accessibilityLabel={props.userAgent}
          accessibilityHint={props.source?.html ?? ''}
          scrollEnabled={props.scrollEnabled}
        />
      );
    }
  );

  return {
    __esModule: true,
    default: MockWebView,
    WebView: MockWebView,
  };
});

jest.mock('expo-location', () => ({
  Accuracy: {
    Balanced: 3,
    High: 4,
    BestForNavigation: 6,
  },
  PermissionStatus: {
    UNDETERMINED: 'undetermined',
    GRANTED: 'granted',
    DENIED: 'denied',
  },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

const mockedLocation = jest.mocked(Location);

function createUserReport(id: string, photoUri?: string): CivicReport {
  return {
    id,
    title: 'Lampu jalan mati',
    description: 'Lampu di persimpangan tidak menyala.',
    category: 'streetlight_out',
    severity: 'medium',
    status: 'pending',
    coordinate: { latitude: -7.8, longitude: 110.3 },
    address: '-7.80000, 110.30000',
    reportedAt: '2026-12-24T06:20:00.000Z',
    reporterName: 'Pelapor',
    upvotes: 0,
    photoUri,
  };
}

async function openFullscreenMap(): Promise<void> {
  await fireEvent.press(screen.getByTestId('open-fullscreen-map-button'));
  await waitFor(() =>
    expect(screen.getByTestId('civic-map-view')).toBeTruthy()
  );
}

async function openReportsTab(): Promise<void> {
  await fireEvent.press(screen.getByTestId('bottom-tab-reports'));
  await waitFor(() => expect(screen.getByTestId('reports-list')).toBeTruthy());
}

const resetStore = () => {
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

describe('Civic Pulse Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDeleteVaultPhoto.mockReset().mockResolvedValue(undefined);
    mockDeleteVaultDocument.mockReset().mockResolvedValue(undefined);
    mockImportVaultDocument.mockReset();
    mockListVaultDocuments.mockReset().mockResolvedValue([]);
    mockGetDocumentAsync.mockReset();
    mockWebViewOnMessage = null;
    resetStore();
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
    jest.mocked(SecureStore.setItemAsync).mockResolvedValue(undefined);
    jest.mocked(SecureStore.deleteItemAsync).mockResolvedValue(undefined);
    jest.mocked(createConfiguredReportFeed).mockReturnValue(null);
    jest.mocked(NetInfo.fetch).mockResolvedValue({
      type: 'unknown',
      isConnected: true,
      isInternetReachable: null,
      details: null,
    } as NetInfoState);
    jest.mocked(NetInfo.addEventListener).mockImplementation(() => jest.fn());
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true } as Response);
    mockResolveLocationName.mockReset().mockResolvedValue({
      status: 'found',
      locationName:
        'Jalan Malioboro\nKecamatan Gondokusuman\nKota/Kabupaten Yogyakarta\nProvinsi Daerah Istimewa Yogyakarta',
      message: 'Nama lokasi ditemukan dari OpenStreetMap.',
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('renders Civic Pulse UI, map section, geofence banner, and initial store reports', async () => {
    await render(<App />);

    expect(projectConfig.expo.icon).toBe('./assets/icon.png');
    expect(projectConfig.expo.android.adaptiveIcon).toEqual({
      backgroundColor: '#1D4ED8',
      foregroundImage: './assets/android-icon-foreground.png',
    });
    expect(projectConfig.expo.plugins).toContainEqual([
      'expo-splash-screen',
      {
        backgroundColor: '#1D4ED8',
        image: './assets/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
      },
    ]);

    expect(screen.getByText('Civic Pulse')).toBeTruthy();
    expect(screen.getByText('Lapor. Peduli. Bersama.')).toBeTruthy();
    expect(screen.getByTestId('home-header-greeting')).toHaveTextContent(
      'Halo, Warga!'
    );
    expect(screen.getByText('Buat Laporan')).toBeTruthy();
    expect(screen.getByText('Pilih jenis kejadian')).toBeTruthy();
    expect(screen.queryByTestId('floating-report-button')).toBeNull();
    expect(screen.queryByTestId('theme-toggle-button')).toBeNull();
    expect(screen.getByTestId('open-local-notifications')).toBeTruthy();
    expect(screen.getByTestId('emergency-mode-button')).toBeTruthy();
    expect(
      StyleSheet.flatten(screen.getByTestId('header-top-row').props.style)
        .flexDirection
    ).toBe('row');
    expect(
      StyleSheet.flatten(
        screen.getByTestId('header-secondary-actions').props.style
      ).flexDirection
    ).toBe('row');
    expect(screen.getByTestId('home-dashboard')).toBeTruthy();
    expect(screen.getByTestId('home-overview')).toBeTruthy();
    expect(screen.getByTestId('local-storage-info')).toHaveTextContent(
      /Laporan tersimpan di perangkat ini/
    );
    [
      'road_damage',
      'fallen_tree',
      'flooding',
      'landslide',
      'streetlight_out',
      'waste_accumulation',
      'facility_damage',
      'other',
    ].forEach((category) => {
      expect(screen.getByTestId(`home-category-${category}`)).toBeTruthy();
    });
    expect(screen.getByTestId('gps-status-card')).toBeTruthy();
    expect(screen.getByTestId('home-gps-controls')).toBeTruthy();
    expect(screen.getAllByTestId('tracking-toggle-button')).toHaveLength(1);
    expect(screen.getAllByTestId('simulate-nearby-button')).toHaveLength(1);
    expect(screen.getAllByTestId('reset-data-button')).toHaveLength(1);
    expect(screen.queryByTestId('reports-list')).toBeNull();
    expect(
      screen.getByTestId('open-fullscreen-map-button').props.accessibilityHint
    ).toBe('Membuka peta interaktif layar penuh');
    expect(screen.getByText('Ketuk untuk memperbesar')).toBeTruthy();
    const previewActionsStyle = StyleSheet.flatten(
      screen.getByTestId('map-preview-bottom-actions').props.style
    );
    expect(previewActionsStyle.flexDirection).toBe('row');
    expect(
      StyleSheet.flatten(screen.getByTestId('tracking-profile-pill').props.style)
        .flex
    ).toBe(1);
    expect(
      StyleSheet.flatten(
        screen.getByTestId('map-preview-expand-hint').props.style
      ).position
    ).not.toBe('absolute');
    expect(screen.queryByTestId('civic-map-view')).toBeNull();

    await openFullscreenMap();
    expect(screen.getByTestId('civic-map-section')).toBeTruthy();
    const mapFilterStyle = StyleSheet.flatten(
      screen.getByTestId('map-category-filter-scroll').props.style
    );
    expect(mapFilterStyle.height).toBe(52);
    expect(mapFilterStyle.flexGrow).toBe(0);
    expect(mapFilterStyle.flexShrink).toBe(0);
    const mapView = screen.getByTestId('civic-map-view');
    expect(mapView.props.accessibilityLabel).toBe('CivicPulse/1.0');
    expect(mapView.props.scrollEnabled).toBe(true);
    expect(mapView.props.accessibilityHint).toContain(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    );
    expect(mapView.props.accessibilityHint).toContain(
      'OpenStreetMap</a> contributors'
    );
    expect(mapView.props.accessibilityHint).toContain(
      'bundled Leaflet JavaScript'
    );
    expect(mapView.props.accessibilityHint).toContain('bundled Leaflet CSS');
    expect(mapView.props.accessibilityHint).not.toContain('unpkg.com');
    expect(mapView.props.accessibilityHint).toContain('L.divIcon');
    expect(mapView.props.accessibilityHint).toContain('L.circle(');
    expect(mapView.props.accessibilityHint).toContain('touchZoom: true');
    expect(mapView.props.accessibilityHint).toContain('doubleClickZoom: true');
    expect(mapView.props.accessibilityHint).toContain('Lokasi Saya');
    expect(screen.getByTestId('map-attribution-badge')).toHaveTextContent(
      '© OpenStreetMap contributors'
    );
    expect(screen.getByTestId('geofence-banner')).toBeTruthy();
    expect(screen.getByTestId('map-category-landslide')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('map-category-landslide'));
    expect(
      screen.getByTestId('map-category-landslide').props.accessibilityState
    ).toEqual({ selected: true });

    await fireEvent.press(screen.getByTestId('close-fullscreen-map-button'));
    await openReportsTab();
    expect(screen.queryByTestId('floating-report-button')).toBeNull();
    expect(screen.getByTestId('app-header-title')).toHaveTextContent('Civic Pulse');
    expect(screen.getByTestId('tab-page-title')).toHaveTextContent('Laporan');
    expect(screen.getByTestId('tab-page-subtitle')).toHaveTextContent(
      'Pantau laporan warga di sekitar'
    );
    expect(
      screen.getByText(`Laporan Infrastruktur (${INITIAL_CIVIC_REPORTS.length})`)
    ).toBeTruthy();
    expect(screen.getByTestId('report-status-badge-rep-001')).toBeTruthy();
    expect(screen.queryByTestId('report-status-action-rep-001')).toBeNull();
    expect(screen.queryByTestId('delete-user-report-rep-001')).toBeNull();
    expect(screen.getByTestId('report-card-rep-001')).toBeTruthy();
    expect(
      screen.getByTestId('report-thumbnail-placeholder-rep-001')
    ).toBeTruthy();
    expect(screen.getByTestId('report-time-rep-001')).toBeTruthy();
    expect(screen.getByTestId('report-distance-rep-001')).toHaveTextContent(
      'Jarak belum tersedia'
    );
  });

  it('opens local notifications and navigates to reports from the home overview', async () => {
    useCivicStore.getState().addLocalNotification({
      kind: 'report_saved',
      title: 'Laporan tersimpan',
      message: 'Laporan tersimpan di perangkat ini.',
    });
    await render(<App />);

    expect(screen.getByTestId('notification-unread-badge')).toHaveTextContent(
      '1'
    );
    expect(
      screen.getByTestId('open-local-notifications').props.accessibilityLabel
    ).toContain('1 belum dibaca');
    await fireEvent.press(screen.getByTestId('open-local-notifications'));
    expect(screen.getByTestId('local-notifications-modal')).toBeTruthy();
    expect(
      screen.getByTestId('local-notifications-safe-area').props.edges
    ).toMatchObject({ top: 'additive', bottom: 'additive' });
    expect(screen.getByText('Laporan tersimpan')).toBeTruthy();
    expect(screen.getByText('Belum dibaca')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mark-notifications-read-button'));
    await waitFor(() =>
      expect(screen.queryByTestId('notification-unread-badge')).toBeNull()
    );
    expect(useCivicStore.getState().localNotifications[0].isRead).toBe(true);
    await fireEvent.press(screen.getByTestId('close-local-notifications'));

    await fireEvent.press(screen.getByTestId('home-view-all-categories'));
    await waitFor(() => expect(screen.getByTestId('reports-list')).toBeTruthy());
  });

  it('opens report creation with the selected home category', async () => {
    await render(<App />);

    await fireEvent.press(screen.getByTestId('home-category-landslide'));
    await waitFor(() =>
      expect(screen.getByTestId('report-creation-modal')).toBeTruthy()
    );
    expect(screen.getByTestId('report-selected-category')).toHaveTextContent(
      /Kategori: Tanah Longsor/
    );
  });

  it('shows local geocoded location on report cards and details', async () => {
    const locationName =
      'Jalan Malioboro\nKecamatan Gondokusuman\nKota/Kabupaten Yogyakarta\nProvinsi Daerah Istimewa Yogyakarta';
    useCivicStore.getState().addReport({
      id: 'report-location-display',
      title: 'Jalan Berlubang',
      description: 'Aspal berlubang di dekat persimpangan.',
      category: 'road_damage',
      severity: 'low',
      status: 'pending',
      coordinate: { latitude: -7.8, longitude: 110.3 },
      address: '-7.80000, 110.30000',
      locationName,
      reportedAt: '2026-12-24T06:00:00.000Z',
      reporterName: 'Warga',
      upvotes: 0,
    });
    await render(<App />);
    await fireEvent.press(screen.getByTestId('bottom-tab-reports'));

    expect(
      screen.getByTestId('report-location-name-report-location-display')
    ).toHaveTextContent(/Jalan Malioboro · Kecamatan Gondokusuman/);
    expect(
      screen.getByTestId(
        'report-location-attribution-report-location-display'
      )
    ).toHaveTextContent('© OpenStreetMap contributors');

    await fireEvent.press(
      screen.getByTestId('report-card-report-location-display')
    );
    expect(
      screen.getByTestId('report-detail-location-name')
    ).toHaveTextContent(/Jalan Malioboro · Kecamatan Gondokusuman/);
    expect(screen.getByText('Sumber lokasi')).toBeTruthy();
  });

  it('records geofence entry and exit transitions in local notifications', async () => {
    await render(<App />);

    await act(async () => {
      useCivicStore.getState().setUserLocation({
        coords: { latitude: -7.75, longitude: 110.4 },
        accuracy: 5,
        altitude: 100,
        speed: 0,
        heading: 0,
        timestamp: 1700000000000,
      });
    });
    expect(
      useCivicStore
        .getState()
        .localNotifications.some((notification) =>
          notification.kind.startsWith('geofence_')
        )
    ).toBe(false);

    await act(async () => {
      useCivicStore.getState().setTrackingActive(true);
      useCivicStore.getState().setUserLocation({
        coords: { latitude: -7.75, longitude: 110.4 },
        accuracy: 5,
        altitude: 100,
        speed: 0,
        heading: 0,
        timestamp: 1700000000500,
      });
    });
    await act(async () => {
      useCivicStore.getState().setUserLocation({
        coords: { latitude: -7.8124, longitude: 110.326 },
        accuracy: 5,
        altitude: 100,
        speed: 0,
        heading: 0,
        timestamp: 1700000001000,
      });
    });

    await waitFor(() =>
      expect(
        useCivicStore
          .getState()
          .localNotifications.some(
            (notification) => notification.kind === 'geofence_entered'
          )
      ).toBe(true)
    );

    await act(async () => {
      useCivicStore.getState().setUserLocation({
        coords: { latitude: -7.75, longitude: 110.4 },
        accuracy: 5,
        altitude: 100,
        speed: 0,
        heading: 0,
        timestamp: 1700000002000,
      });
    });

    await waitFor(() =>
      expect(
        useCivicStore
          .getState()
          .localNotifications.some(
            (notification) => notification.kind === 'geofence_exited'
          )
      ).toBe(true)
    );
  });

  it('uses the shared branded header and one page title across all tabs', async () => {
    await render(<App />);

    const tabIds = ['home', 'reports', 'documents', 'profile'];
    tabIds.forEach((tab) => {
      expect(screen.getByTestId(`bottom-tab-${tab}`)).toBeTruthy();
    });
    expect(
      screen.getByTestId('bottom-tab-home').props.accessibilityState.selected
    ).toBe(true);
    expect(screen.getByTestId('app-header-logo')).toBeTruthy();
    const sharedHeaderMinHeight = StyleSheet.flatten(
      screen.getByTestId('app-header').props.style
    ).minHeight;

    await fireEvent.press(screen.getByTestId('bottom-tab-reports'));
    expect(
      screen.getByTestId('bottom-tab-reports').props.accessibilityState.selected
    ).toBe(true);
    expect(screen.getByTestId('reports-list')).toBeTruthy();
    expect(screen.getByTestId('report-card-rep-001')).toBeTruthy();
    expect(screen.getByTestId('app-header')).toBeTruthy();
    expect(screen.getByTestId('app-header-logo')).toBeTruthy();
    expect(screen.getByTestId('app-header-title')).toHaveTextContent('Civic Pulse');
    expect(
      StyleSheet.flatten(screen.getByTestId('app-header').props.style).minHeight
    ).toBe(sharedHeaderMinHeight);
    expect(screen.getByText('Lapor. Peduli. Bersama.')).toBeTruthy();
    expect(screen.getByTestId('tab-page-title')).toHaveTextContent('Laporan');
    expect(screen.getByTestId('tab-page-subtitle')).toHaveTextContent(
      'Pantau laporan warga di sekitar'
    );
    expect(screen.queryByTestId('home-header-greeting')).toBeNull();
    expect(screen.getByTestId('header-greeting-spacer')).toBeTruthy();
    expect(screen.queryByTestId('floating-report-button')).toBeNull();

    await fireEvent.press(screen.getByTestId('bottom-tab-documents'));
    await waitFor(() =>
      expect(screen.getByTestId('document-vault-tab')).toBeTruthy()
    );
    expect(screen.getByTestId('app-header')).toBeTruthy();
    expect(screen.getByTestId('app-header-logo')).toBeTruthy();
    expect(screen.getByTestId('app-header-title')).toHaveTextContent('Civic Pulse');
    expect(
      StyleSheet.flatten(screen.getByTestId('app-header').props.style).minHeight
    ).toBe(sharedHeaderMinHeight);
    expect(screen.getByTestId('tab-page-title')).toHaveTextContent('Dokumen');
    expect(screen.queryByTestId('tab-page-subtitle')).toBeNull();
    expect(screen.queryByText('Document Vault')).toBeNull();
    expect(screen.queryByTestId('open-vault-from-documents-tab')).toBeNull();
    expect(screen.getByTestId('vault-empty')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('take-photo-from-vault'));
    expect(screen.getByTestId('report-creation-modal')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('close-report-modal-button'));

    await fireEvent.press(screen.getByTestId('bottom-tab-profile'));
    expect(screen.getByTestId('profile-screen')).toBeTruthy();
    expect(screen.getByTestId('app-header')).toBeTruthy();
    expect(screen.getByTestId('app-header-logo')).toBeTruthy();
    expect(screen.getByTestId('app-header-title')).toHaveTextContent('Civic Pulse');
    expect(screen.getByTestId('tab-page-title')).toHaveTextContent('Profil');
    expect(screen.getAllByText('Profil')).toHaveLength(2);
    expect(
      StyleSheet.flatten(screen.getByTestId('app-header').props.style).minHeight
    ).toBe(sharedHeaderMinHeight);
    expect(screen.queryByTestId('floating-report-button')).toBeNull();
    await waitFor(() =>
      expect(screen.queryByTestId('profile-identity-loading')).toBeNull()
    );

    await fireEvent.press(screen.getByTestId('bottom-tab-home'));
    expect(screen.getByTestId('home-header-greeting')).toHaveTextContent(
      'Halo, Warga!'
    );
    expect(screen.queryByTestId('tab-page-heading')).toBeNull();
    expect(screen.queryByTestId('floating-report-button')).toBeNull();
    await fireEvent.press(screen.getByTestId('home-category-road_damage'));
    await waitFor(() =>
      expect(screen.getByTestId('report-creation-modal')).toBeTruthy()
    );
    expect(screen.getByTestId('report-selected-category')).toHaveTextContent(
      /Kategori: Jalan Berlubang/
    );
  });

  it('imports picker files into the Vault and previews imported images', async () => {
    const imageDocument: VaultDocument = {
      name: 'sidewalk.jpg',
      uri: 'file:///documents/vault/sidewalk.jpg',
      size: 2048,
      type: 'image',
      modifiedAt: 1700000000000,
    };
    const pdfDocument: VaultDocument = {
      name: 'inspection.pdf',
      uri: 'file:///documents/vault/inspection.pdf',
      size: 4096,
      type: 'pdf',
      modifiedAt: 1700000000000,
    };
    mockGetDocumentAsync.mockResolvedValueOnce({
      canceled: true,
      assets: null,
    });
    mockImportVaultDocument.mockResolvedValue(imageDocument);
    await render(<App />);
    await fireEvent.press(screen.getByTestId('bottom-tab-documents'));
    await waitFor(() =>
      expect(screen.getByTestId('vault-empty')).toBeTruthy()
    );

    await fireEvent.press(screen.getByTestId('pick-vault-file'));
    expect(mockImportVaultDocument).not.toHaveBeenCalled();
    expect(screen.queryByTestId('vault-error')).toBeNull();

    mockGetDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///cache/sidewalk.jpg',
          name: 'sidewalk.jpg',
          mimeType: 'image/jpeg',
          size: 2048,
          lastModified: 1700000000000,
        },
      ],
    });
    mockListVaultDocuments.mockResolvedValue([imageDocument, pdfDocument]);
    await fireEvent.press(screen.getByTestId('pick-vault-file'));

    await waitFor(() =>
      expect(screen.getByTestId('vault-document-sidewalk.jpg')).toBeTruthy()
    );
    expect(mockGetDocumentAsync).toHaveBeenLastCalledWith({
      type: ['application/pdf', 'image/*'],
      multiple: false,
      copyToCacheDirectory: true,
    });
    expect(mockImportVaultDocument).toHaveBeenCalledWith(
      'file:///cache/sidewalk.jpg',
      'sidewalk.jpg',
      'image/jpeg',
      2048
    );
    expect(screen.getByText('PDF')).toBeTruthy();
    expect(
      screen.getByTestId('vault-document-inspection.pdf')
    ).toHaveTextContent(/4 KB/);
    expect(
      screen.getByTestId('vault-document-inspection.pdf')
    ).toHaveTextContent(/2023/);

    await fireEvent.press(
      screen.getByLabelText('Pratinjau gambar sidewalk.jpg')
    );
    expect(screen.getByTestId('vault-image-preview')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('close-vault-image-preview'));
  });

  it('confirms Vault file deletion and synchronizes a report photo reference', async () => {
    const imageDocument: VaultDocument = {
      name: 'report-user-vault-photo.jpg',
      uri: 'file:///documents/vault/report-user-vault-photo.jpg',
      size: 2048,
      type: 'image',
      modifiedAt: 1700000000000,
    };
    mockListVaultDocuments.mockResolvedValue([imageDocument]);
    mockDeleteVaultDocument.mockResolvedValue(undefined);
    const report = createUserReport(imageDocument.name, imageDocument.uri);
    useCivicStore.getState().addReport(report);
    await render(<App />);
    await fireEvent.press(screen.getByTestId('bottom-tab-documents'));
    await waitFor(() =>
      expect(
        screen.getByTestId(`vault-document-${imageDocument.name}`)
      ).toBeTruthy()
    );

    let confirmDelete: (() => void) | undefined;
    jest.spyOn(ReactNative.Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      const onPress = buttons?.find((button) => button.text === 'Hapus')?.onPress;
      confirmDelete = onPress ? () => onPress() : undefined;
    });
    await fireEvent.press(
      screen.getByTestId(`delete-vault-document-${imageDocument.name}`)
    );
    expect(mockDeleteVaultDocument).not.toHaveBeenCalled();
    await act(async () => {
      confirmDelete?.();
    });

    await waitFor(() =>
      expect(
        screen.queryByTestId(`vault-document-${imageDocument.name}`)
      ).toBeNull()
    );
    expect(mockDeleteVaultDocument).toHaveBeenCalledWith(imageDocument.name);
    expect(
      useCivicStore
        .getState()
        .userReports.find((item) => item.id === report.id)?.photoUri
    ).toBeUndefined();
  });

  it('surfaces picker and Vault deletion failures without crashing or dropping files', async () => {
    const imageDocument: VaultDocument = {
      name: 'failure-case.png',
      uri: 'file:///documents/vault/failure-case.png',
      size: 1024,
      type: 'image',
      modifiedAt: 1700000000000,
    };
    mockListVaultDocuments.mockResolvedValue([imageDocument]);
    mockGetDocumentAsync.mockRejectedValue(new Error('Picker unavailable.'));
    mockDeleteVaultDocument.mockRejectedValue(new Error('Storage unavailable.'));
    await render(<App />);
    await fireEvent.press(screen.getByTestId('bottom-tab-documents'));
    await waitFor(() =>
      expect(
        screen.getByTestId(`vault-document-${imageDocument.name}`)
      ).toBeTruthy()
    );

    await fireEvent.press(screen.getByTestId('pick-vault-file'));
    await waitFor(() =>
      expect(screen.getByTestId('vault-error')).toHaveTextContent(
        'Picker unavailable.'
      )
    );

    let confirmDelete: (() => void) | undefined;
    jest.spyOn(ReactNative.Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      const onPress = buttons?.find((button) => button.text === 'Hapus')?.onPress;
      confirmDelete = onPress ? () => onPress() : undefined;
    });
    await fireEvent.press(
      screen.getByTestId(`delete-vault-document-${imageDocument.name}`)
    );
    await act(async () => {
      confirmDelete?.();
    });
    await waitFor(() =>
      expect(screen.getByTestId('vault-error')).toHaveTextContent(
        /Berkas tidak dapat dihapus\./
      )
    );
    expect(
      screen.getByTestId(`vault-document-${imageDocument.name}`)
    ).toBeTruthy();
  });

  it('lets profile users manage SecureStore identity and choose a persisted theme', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByTestId('bottom-tab-profile'));
    await waitFor(() =>
      expect(screen.queryByTestId('profile-identity-loading')).toBeNull()
    );

    expect(screen.getByTestId('profile-app-version')).toHaveTextContent(
      'Versi aplikasi 1.0.0'
    );
    expect(screen.getByText(/tidak dienkripsi/)).toBeTruthy();
    expect(screen.getByTestId('profile-theme-system').props.accessibilityState)
      .toEqual({ selected: true });

    await fireEvent.press(screen.getByTestId('edit-profile-identity-button'));
    await fireEvent.changeText(screen.getByTestId('profile-name-input'), 'Sari Warga');
    await fireEvent.changeText(screen.getByTestId('profile-phone-input'), '+62 812 3456 7890');
    await fireEvent.press(screen.getByTestId('save-profile-identity-button'));

    await waitFor(() =>
      expect(screen.getByTestId('profile-identity-name')).toHaveTextContent(
        'Sari Warga'
      )
    );
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      expect.any(String),
      JSON.stringify({ name: 'Sari Warga', phone: '+62 812 3456 7890' })
    );
    expect(screen.getByTestId('profile-identity-phone')).toHaveTextContent(
      '+62 812 3456 7890'
    );

    let deleteIdentity: (() => void) | undefined;
    jest.spyOn(ReactNative.Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      const onPress = buttons?.find((button) => button.text === 'Hapus')?.onPress;
      deleteIdentity = onPress ? () => onPress() : undefined;
    });
    await fireEvent.press(screen.getByTestId('delete-profile-identity-button'));
    await act(async () => {
      deleteIdentity?.();
    });
    await waitFor(() =>
      expect(screen.getByTestId('profile-identity-name')).toHaveTextContent(
        'Identitas belum ditambahkan'
      )
    );
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(expect.any(String));

    await fireEvent.press(screen.getByTestId('profile-theme-dark'));
    expect(useCivicStore.getState().themePreference).toBe('dark');
    expect(
      StyleSheet.flatten(screen.getByTestId('civic-pulse-root').props.style)
        .backgroundColor
    ).toBe(DARK_THEME.background);
    const persistedStore = await AsyncStorage.getItem('civic-pulse-store');
    expect(JSON.parse(persistedStore!).state.themePreference).toBe('dark');
  });

  it('shows activity totals and persists profile notification preferences', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByTestId('bottom-tab-profile'));
    await waitFor(() =>
      expect(screen.getByTestId('profile-activity-card')).toBeTruthy()
    );

    const pendingCount = useCivicStore
      .getState()
      .reports.filter((report) => report.status === 'pending').length;
    expect(
      screen.getByTestId('profile-report-count-pending')
    ).toHaveTextContent(`${pendingCount}Menunggu`);
    expect(screen.getByTestId('profile-report-help')).toBeTruthy();
    expect(screen.getByTestId('profile-notification-settings')).toBeTruthy();

    await fireEvent(
      screen.getByTestId('profile-notification-report_saved'),
      'valueChange',
      false
    );
    expect(
      useCivicStore.getState().notificationPreferences.report_saved
    ).toBe(false);
    useCivicStore.getState().addLocalNotification({
      kind: 'report_saved',
      title: 'Laporan tersimpan',
      message: 'Tersimpan di perangkat ini.',
    });
    expect(useCivicStore.getState().localNotifications).toHaveLength(0);

    const persistedStore = await AsyncStorage.getItem('civic-pulse-store');
    expect(JSON.parse(persistedStore!).state.notificationPreferences.report_saved)
      .toBe(false);
  });

  it('confirms before clearing the local notification history', async () => {
    useCivicStore.getState().addLocalNotification({
      kind: 'report_saved',
      title: 'Laporan tersimpan',
      message: 'Tersimpan di perangkat ini.',
    });
    await render(<App />);
    await fireEvent.press(screen.getByTestId('open-local-notifications'));

    let confirmClear: (() => void) | undefined;
    jest.spyOn(ReactNative.Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      const onPress = buttons?.find((button) => button.text === 'Hapus semua')?.onPress;
      confirmClear = onPress ? () => onPress() : undefined;
    });

    await fireEvent.press(screen.getByTestId('clear-all-notifications-button'));
    expect(useCivicStore.getState().localNotifications).toHaveLength(1);
    await act(async () => {
      confirmClear?.();
    });
    await waitFor(() =>
      expect(useCivicStore.getState().localNotifications).toHaveLength(0)
    );
    expect(screen.getByTestId('empty-local-notifications')).toBeTruthy();
  });

  it('unregisters the WebView message listener on unmount', async () => {
    const { unmount } = await render(<App />);
    await openFullscreenMap();
    await waitFor(() =>
      expect(screen.getByTestId('civic-map-view')).toBeTruthy()
    );
    expect(mockWebViewOnMessage).not.toBeNull();

    await unmount();

    expect(mockWebViewOnMessage).toBeNull();
  });

  it('opens the full-screen map and closes it from the safe-area X button', async () => {
    await render(<App />);
    expect(screen.queryByTestId('civic-map-view')).toBeNull();

    await openFullscreenMap();
    const closeButton = screen.getByTestId('close-fullscreen-map-button');
    expect(
      screen.getByTestId('civic-map-safe-area').props.edges
    ).toMatchObject({ top: 'additive', bottom: 'additive' });
    expect(closeButton.props.accessibilityLabel).toBe('Tutup peta');
    expect(StyleSheet.flatten(closeButton.props.style)).toMatchObject({
      width: 48,
      height: 48,
    });
    expect(screen.getByTestId('map-attribution-badge')).toHaveTextContent(
      '© OpenStreetMap contributors'
    );

    await fireEvent.press(screen.getByTestId('recenter-map-button'));
    expect(
      mockWebViewInjectJavaScript.mock.calls.some(([script]) =>
        script.includes('window.centerCivicMap')
      )
    ).toBe(true);

    await fireEvent.press(closeButton);
    await waitFor(() => {
      expect(screen.queryByTestId('civic-map-view')).toBeNull();
    });
    expect(mockWebViewOnMessage).toBeNull();
    expect(screen.getByTestId('open-fullscreen-map-button')).toBeTruthy();
  });

  it('closes the full-screen map through Android Back handling', async () => {
    await render(<App />);
    await openFullscreenMap();

    const modal = screen.getByTestId('civic-map-fullscreen-modal');
    await act(async () => {
      modal.props.onRequestClose();
    });

    await waitFor(() => {
      expect(screen.queryByTestId('civic-map-view')).toBeNull();
    });
    expect(mockWebViewOnMessage).toBeNull();
  });

  it('restores the full-screen map viewport after closing and reopening in-session', async () => {
    await render(<App />);
    await openFullscreenMap();

    await act(async () => {
      mockWebViewOnMessage?.({
        nativeEvent: {
          data: JSON.stringify({
            type: 'viewport-changed',
            center: { latitude: 12.3456, longitude: 78.9012 },
            zoom: 8,
          }),
        },
      });
    });

    await fireEvent.press(screen.getByTestId('close-fullscreen-map-button'));
    await waitFor(() => {
      expect(screen.queryByTestId('civic-map-view')).toBeNull();
    });
    expect(mockWebViewOnMessage).toBeNull();

    mockWebViewInjectJavaScript.mockClear();
    await openFullscreenMap();
    await waitFor(() => {
      expect(
        mockWebViewInjectJavaScript.mock.calls.some(([script]) =>
          script.includes(
            'window.restoreCivicMapViewport({"center":{"latitude":12.3456,"longitude":78.9012},"zoom":8}); true;'
          )
        )
      ).toBe(true);
    });

    const position = JSON.stringify({
      center: { latitude: 12.3456, longitude: 78.9012 },
      zoom: 8,
    });
    expect(JSON.stringify(useCivicStore.getState())).not.toContain(position);
    const persistedStore = await AsyncStorage.getItem('civic-pulse-store');
    expect(persistedStore ?? '').not.toContain(position);
  });

  it('waits for persisted preferences before rendering the themed screen', async () => {
    useCivicStore.setState({ hasHydrated: false });

    const { unmount } = await render(<App />);
    expect(screen.getByTestId('app-hydrating')).toBeTruthy();
    expect(screen.getAllByTestId(/hydration-skeleton/)).toHaveLength(3);
    expect(screen.queryByTestId('civic-pulse-root')).toBeNull();

    await act(async () => {
      useCivicStore.getState().setHasHydrated(true);
    });
    await waitFor(() =>
      expect(screen.getByTestId('civic-pulse-root')).toBeTruthy()
    );
    await unmount();
  });

  it('shows local-only network status and switches to the offline indicator', async () => {
    let networkListener: ((state: NetInfoState) => void) | undefined;
    jest.mocked(NetInfo.addEventListener).mockImplementation((listener) => {
      networkListener = listener;
      return jest.fn();
    });

    await render(<App />);
    await openReportsTab();
    await waitFor(() => {
      expect(screen.getByTestId('connectivity-status')).toHaveTextContent(
        /Online/
      );
      expect(screen.getByTestId('community-feed-status')).toHaveTextContent(
        'Menggunakan data lokal'
      );
    });

    await act(async () => {
      networkListener?.({
        type: 'none',
        isConnected: false,
        isInternetReachable: false,
        details: null,
      } as NetInfoState);
    });
    expect(screen.getByTestId('connectivity-status')).toHaveTextContent(
      /Offline/
    );
    expect(screen.getByTestId('community-feed-status')).toHaveTextContent(
      'Menggunakan data lokal'
    );
    expect(
      useCivicStore
        .getState()
        .localNotifications.some(
          (notification) => notification.kind === 'connection_offline'
        )
    ).toBe(true);

    await act(async () => {
      networkListener?.({
        type: 'unknown',
        isConnected: true,
        isInternetReachable: null,
        details: null,
      } as NetInfoState);
    });
    await waitFor(() =>
      expect(
        useCivicStore
          .getState()
          .localNotifications.some(
            (notification) => notification.kind === 'connection_online'
          )
      ).toBe(true)
    );
  });

  it('shows connected and retrying community-feed statuses while keeping local reports', async () => {
    let changeConnectionStatus:
      | ((
          status: ReportFeedConnectionStatus,
          error?: Error
        ) => void)
      | undefined;
    const service: ReportFeedService = {
      fetchReports: jest.fn().mockResolvedValue([]),
      subscribe: jest.fn((_onReport, onStatus) => {
        changeConnectionStatus = onStatus;
        onStatus('SUBSCRIBED');
        return jest.fn();
      }),
      publishReport: jest.fn().mockResolvedValue(undefined),
    };
    jest.mocked(createConfiguredReportFeed).mockReturnValue(service);
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await render(<App />);
    await openReportsTab();
    await waitFor(() =>
      expect(screen.getByTestId('community-feed-status')).toHaveTextContent(
        'Terhubung ke feed komunitas'
      )
    );

    await act(async () => {
      changeConnectionStatus?.(
        'CHANNEL_ERROR',
        new Error('Simulated connection failure.')
      );
    });
    expect(screen.getByTestId('community-feed-status')).toHaveTextContent(
      'Feed gagal, mencoba lagi'
    );
    expect(screen.getByTestId('report-card-rep-001')).toBeTruthy();
  });

  it('upvotes a report and reflects the updated count in both UI and Zustand store', async () => {
    await render(<App />);
    await openReportsTab();

    expect(screen.getByTestId('upvote-count-rep-001')).toHaveTextContent('18');

    await fireEvent.press(screen.getByTestId('upvote-button-rep-001'));

    expect(screen.getByTestId('upvote-count-rep-001')).toHaveTextContent('19');
    const updatedReport = useCivicStore
      .getState()
      .reports.find((r) => r.id === 'rep-001');
    expect(updatedReport?.upvotes).toBe(19);
  });

  it('renders Vault photos and uses dark theme tokens in report cards', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    const report = createUserReport(
      'user-report-thumbnail-dark',
      'file:///documents/vault/report-user-report-thumbnail-dark.jpg'
    );
    useCivicStore.getState().addReport(report);
    await render(<App />);
    await openReportsTab();

    expect(screen.getByTestId(`report-thumbnail-${report.id}`).props.source).toEqual({
      uri: report.photoUri,
    });
    expect(
      StyleSheet.flatten(
        screen.getByTestId(`report-card-container-${report.id}`).props.style
      )
        .backgroundColor
    ).toBe(DARK_THEME.surface);
    expect(StyleSheet.flatten(screen.getByText(report.title).props.style).color)
      .toBe(DARK_THEME.text);
  });

  it('opens report details and persists category, description, and status edits', async () => {
    const report = createUserReport('user-report-status-ui');
    useCivicStore.getState().addReport(report);
    await render(<App />);
    await openReportsTab();

    await fireEvent.press(screen.getByTestId(`report-card-${report.id}`));
    expect(screen.getByTestId('report-detail-modal')).toBeTruthy();
    expect(
      screen.getByTestId('report-detail-safe-area').props.edges
    ).toMatchObject({ top: 'additive', bottom: 'additive' });
    expect(screen.getByTestId('report-detail-title')).toHaveTextContent(
      report.title
    );
    expect(screen.getByTestId('report-detail-photo-placeholder')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('edit-user-report-button'));

    await fireEvent.changeText(screen.getByTestId('edit-report-description'), '   ');
    await fireEvent.press(screen.getByTestId('save-edit-report-button'));
    expect(screen.getByTestId('edit-report-error')).toHaveTextContent(
      'Deskripsi wajib diisi.'
    );

    await fireEvent.press(screen.getByTestId('edit-category-flooding'));
    await fireEvent.changeText(
      screen.getByTestId('edit-report-description'),
      'Genangan menutupi akses jalan.'
    );
    await fireEvent.press(screen.getByTestId('edit-status-resolved'));
    await fireEvent.press(screen.getByTestId('save-edit-report-button'));

    expect(useCivicStore.getState().userReports[0]).toMatchObject({
      category: 'flooding',
      description: 'Genangan menutupi akses jalan.',
      status: 'resolved',
    });
    expect(screen.getByTestId('report-detail-title')).toHaveTextContent(
      report.title
    );

    const persistedStore = await AsyncStorage.getItem('civic-pulse-store');
    expect(
      JSON.parse(persistedStore!).state.userReports.find(
        (item: CivicReport) => item.id === report.id
      )
    ).toMatchObject({
      category: 'flooding',
      description: 'Genangan menutupi akses jalan.',
      status: 'resolved',
    });

    await fireEvent.press(screen.getByTestId('close-report-detail-button'));
    await fireEvent.press(screen.getByTestId('bottom-tab-home'));
    await openFullscreenMap();
    await waitFor(() => {
      expect(
        mockWebViewInjectJavaScript.mock.calls.some(([script]) =>
          script.includes('"status":"resolved"') &&
          script.includes('"resolvedMarkerBg"')
        )
      ).toBe(true);
    });
  });

  it('keeps sample reports read-only and explains the restriction', async () => {
    await render(<App />);
    await openReportsTab();
    await fireEvent.press(screen.getByTestId('report-card-rep-001'));

    expect(screen.getByTestId('read-only-report-notice')).toBeTruthy();
    expect(screen.queryByTestId('edit-user-report-button')).toBeNull();
    expect(screen.queryByTestId('delete-user-report-button')).toBeNull();
  });

  it('deletes only after confirmation and removes the linked photo and map marker', async () => {
    const report = createUserReport(
      'user-report-delete-ui',
      'file:///documents/vault/report-user-report-delete-ui.jpg'
    );
    useCivicStore.getState().addReport(report);
    await render(<App />);
    await openReportsTab();

    expect(
      useCivicStore.getState().reports.some((item) => item.id === report.id)
    ).toBe(true);
    await fireEvent.press(screen.getByTestId(`report-card-${report.id}`));
    const deleteButton = screen.getByTestId('delete-user-report-button');
    expect(deleteButton.props.accessibilityLabel).toBe('Hapus laporan');
    expect(
      StyleSheet.flatten(deleteButton.props.style).minHeight
    ).toBeGreaterThanOrEqual(44);

    let confirmDeletion: (() => void) | undefined;
    const alertSpy = jest
      .spyOn(ReactNative.Alert, 'alert')
      .mockImplementation((title, _message, buttons) => {
        if (title === 'Hapus laporan?') {
          const onPress = buttons?.find(
            (button) => button.text === 'Hapus'
          )?.onPress;
          confirmDeletion = onPress ? () => onPress() : undefined;
        }
      });

    await fireEvent.press(deleteButton);
    expect(alertSpy).toHaveBeenCalledWith(
      'Hapus laporan?',
      expect.stringContaining('Document Vault'),
      expect.any(Array)
    );
    expect(mockDeleteVaultPhoto).not.toHaveBeenCalled();
    expect(
      useCivicStore.getState().userReports.some((item) => item.id === report.id)
    ).toBe(true);

    await act(async () => {
      confirmDeletion?.();
    });
    await waitFor(() => {
      expect(screen.queryByTestId(`report-card-${report.id}`)).toBeNull();
      expect(
        useCivicStore
          .getState()
          .reports.some((item) => item.id === report.id)
      ).toBe(false);
    });
    expect(mockDeleteVaultPhoto).toHaveBeenCalledWith(
      'report-user-report-delete-ui.jpg'
    );

    const persistedStore = await AsyncStorage.getItem('civic-pulse-store');
    expect(
      JSON.parse(persistedStore!).state.userReports.some(
        (item: CivicReport) => item.id === report.id
      )
    ).toBe(false);

    alertSpy.mockRestore();
    mockWebViewInjectJavaScript.mockClear();
    await fireEvent.press(screen.getByTestId('bottom-tab-home'));
    await openFullscreenMap();
    await waitFor(() => {
      expect(
        mockWebViewInjectJavaScript.mock.calls.some(([script]) =>
          script.includes('window.renderCivicMapData')
        )
      ).toBe(true);
    });
    expect(
      mockWebViewInjectJavaScript.mock.calls.some(([script]) =>
        script.includes(report.id)
      )
    ).toBe(false);
  });

  it('keeps report deletion safe and explains when the Vault photo cannot be deleted', async () => {
    const report = createUserReport(
      'user-report-photo-failure',
      'file:///documents/vault/report-user-report-photo-failure.jpg'
    );
    useCivicStore.getState().addReport(report);
    mockDeleteVaultPhoto.mockRejectedValueOnce(
      new Error('Simulated file deletion failure')
    );
    await render(<App />);
    await openReportsTab();
    await fireEvent.press(screen.getByTestId(`report-card-${report.id}`));

    let confirmDeletion: (() => void) | undefined;
    const alerts: string[] = [];
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest
      .spyOn(ReactNative.Alert, 'alert')
      .mockImplementation((title, message, buttons) => {
        alerts.push(`${title} ${message ?? ''}`);
        if (title === 'Hapus laporan?') {
          const onPress = buttons?.find(
            (button) => button.text === 'Hapus'
          )?.onPress;
          confirmDeletion = onPress ? () => onPress() : undefined;
        }
      });

    await fireEvent.press(screen.getByTestId('delete-user-report-button'));
    await act(async () => {
      confirmDeletion?.();
    });

    await waitFor(() => {
      expect(screen.queryByTestId(`report-card-${report.id}`)).toBeNull();
      expect(
        alerts.some((alert) => alert.includes('tidak dapat dihapus'))
      ).toBe(true);
    });
    expect(mockDeleteVaultPhoto).toHaveBeenCalledWith(
      'report-user-report-photo-failure.jpg'
    );
  });

  it('selects a report when its Leaflet marker sends a tap event', async () => {
    await render(<App />);
    await openFullscreenMap();

    await act(async () => {
      mockWebViewOnMessage?.({
        nativeEvent: {
          data: JSON.stringify({
            type: 'report-selected',
            reportId: 'rep-002',
          }),
        },
      });
    });

    expect(useCivicStore.getState().selectedReportId).toBe('rep-002');
    expect(screen.queryByTestId('selected-report-banner')).toBeNull();
    await fireEvent.press(screen.getByTestId('close-fullscreen-map-button'));
    await openReportsTab();
    expect(screen.getByTestId('selected-report-banner')).toHaveTextContent(
      /Terpilih: Genangan Banjir Setinggi 35 cm/
    );
  });

  it('selects and clears a report via UI cards and synchronizes with Zustand store', async () => {
    await render(<App />);
    await openReportsTab();

    await fireEvent.press(screen.getByTestId('report-card-rep-002'));

    expect(useCivicStore.getState().selectedReportId).toBe('rep-002');
    expect(screen.getByTestId('report-detail-modal')).toBeTruthy();
    expect(screen.getByTestId('selected-report-banner')).toHaveTextContent(
      /Terpilih: Genangan Banjir Setinggi 35 cm/
    );

    await fireEvent.press(screen.getByTestId('close-report-detail-button'));
    await fireEvent.press(screen.getByTestId('clear-selection-button'));

    expect(useCivicStore.getState().selectedReportId).toBeNull();
    expect(screen.queryByTestId('selected-report-banner')).toBeNull();
  });

  it('filters reports by category chip and RxJS-debounced search query', async () => {
    jest.useFakeTimers();
    await render(<App />);
    await openReportsTab();

    await fireEvent.press(screen.getByTestId('category-chip-flooding'));

    expect(useCivicStore.getState().activeCategoryFilter).toBe('flooding');
    const expectedFloodCount = INITIAL_CIVIC_REPORTS.filter(
      (r) => r.category === 'flooding'
    ).length;
    expect(
      screen.getByText(`Laporan Infrastruktur (${expectedFloodCount})`)
    ).toBeTruthy();
    expect(screen.getByTestId('report-card-rep-002')).toBeTruthy();
    expect(screen.queryByTestId('report-card-rep-001')).toBeNull();

    await fireEvent.press(screen.getByTestId('category-chip-all'));
    expect(
      screen.getByText(`Laporan Infrastruktur (${INITIAL_CIVIC_REPORTS.length})`)
    ).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId('report-search-input'),
      'Winongo'
    );
    await act(async () => {
      jest.advanceTimersByTime(200);
    });

    expect(screen.getByText('Laporan Infrastruktur (1)')).toBeTruthy();
    expect(screen.getByTestId('report-card-rep-002')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId('report-search-input'),
      'kata-yang-tidak-ada'
    );
    await act(async () => {
      jest.advanceTimersByTime(200);
    });

    expect(screen.getByTestId('empty-reports-state')).toBeTruthy();
  });

  it('toggles emergency mode and updates tracking profile pill and store', async () => {
    await render(<App />);

    expect(screen.getByTestId('tracking-profile-pill')).toHaveTextContent(
      `Diam / Hemat Daya (25 m) • ${INITIAL_DISASTER_ZONES.length} Zona`
    );

    await fireEvent.press(screen.getByTestId('emergency-mode-button'));

    expect(useCivicStore.getState().isEmergencyMode).toBe(true);
    expect(screen.getByText('Darurat Aktif')).toBeTruthy();
    expect(screen.getByTestId('tracking-profile-pill')).toHaveTextContent(
      `Darurat (3 m) • ${INITIAL_DISASTER_ZONES.length} Zona`
    );
  });

  it('starts GPS tracking, evaluates geofence alert, and computes Haversine distances', async () => {
    const mockRemove = jest.fn();
    let positionCallback:
      | ((location: Location.LocationObject) => void)
      | null = null;

    mockedLocation.getForegroundPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: true,
      expires: 'never',
      status: Location.PermissionStatus.UNDETERMINED,
    });
    mockedLocation.requestForegroundPermissionsAsync.mockResolvedValue({
      granted: true,
      canAskAgain: true,
      expires: 'never',
      status: Location.PermissionStatus.GRANTED,
    });
    mockedLocation.watchPositionAsync.mockImplementation(async (_opts, cb) => {
      positionCallback = cb;
      return { remove: mockRemove };
    });

    const { unmount } = await render(<App />);
    await openFullscreenMap();

    await fireEvent.press(screen.getByTestId('tracking-toggle-button'));

    await waitFor(() => {
      expect(mockedLocation.watchPositionAsync).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByTestId('permission-status-label')).toHaveTextContent(
      'Izin GPS: granted'
    );

    await act(async () => {
      positionCallback?.({
        coords: {
          latitude: -7.8124,
          longitude: 110.326,
          altitude: 100,
          accuracy: 5,
          altitudeAccuracy: 3,
          heading: 0,
          speed: 1.5,
        },
        timestamp: 1700000001000,
      });
    });

    expect(screen.getByTestId('geofence-banner')).toHaveTextContent(
      /Peringatan Geofence/
    );
    expect(screen.getByTestId('gps-status-text')).toHaveTextContent('GPS aktif');
    expect(screen.getByTestId('gps-coordinates-text')).toHaveTextContent(
      /-7\.81240, 110\.32600/
    );
    expect(screen.getByTestId('gps-last-updated-text')).not.toHaveTextContent(
      'Belum ada pembaruan'
    );
    expect(
      mockWebViewInjectJavaScript.mock.calls.some(([script]) =>
        script.includes('-7.8124')
      )
    ).toBe(true);
    expect(screen.getByTestId('tracking-profile-pill')).toHaveTextContent(
      `Berjalan (10 m) • ${INITIAL_DISASTER_ZONES.length} Zona`
    );
    await fireEvent.press(screen.getByTestId('close-fullscreen-map-button'));
    await openReportsTab();
    expect(screen.getByTestId('report-distance-rep-002')).toHaveTextContent(
      '49 m'
    );

    // Stopping GPS cleans up the active watch subscription (1st cleanup occurred on adaptive interval change)
    await fireEvent.press(screen.getByTestId('bottom-tab-home'));
    await fireEvent.press(screen.getByTestId('tracking-toggle-button'));
    expect(screen.getByTestId('gps-status-text')).toHaveTextContent(
      'GPS nonaktif'
    );
    expect(mockRemove).toHaveBeenCalledTimes(2);

    await unmount();
    expect(mockRemove).toHaveBeenCalled();
  });

  it('displays explicit error banner when location permission is denied', async () => {
    mockedLocation.getForegroundPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: true,
      expires: 'never',
      status: Location.PermissionStatus.UNDETERMINED,
    });
    mockedLocation.requestForegroundPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: true,
      expires: 'never',
      status: Location.PermissionStatus.DENIED,
    });

    await render(<App />);
    await fireEvent.press(screen.getByTestId('tracking-toggle-button'));

    await waitFor(() => {
      expect(screen.getByTestId('location-error-banner')).toBeTruthy();
    });
    expect(useCivicStore.getState().permissionState).toBe('denied');
    expect(useCivicStore.getState().isTracking).toBe(false);
  });

  it('does not request location again when permission is permanently blocked', async () => {
    mockedLocation.getForegroundPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: false,
      expires: 'never',
      status: Location.PermissionStatus.DENIED,
    });

    await render(<App />);
    await fireEvent.press(screen.getByTestId('tracking-toggle-button'));

    await waitFor(() => {
      expect(screen.getByTestId('location-error-banner')).toBeTruthy();
    });
    expect(useCivicStore.getState().permissionState).toBe('blocked');
    expect(mockedLocation.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(screen.getByTestId('location-error-banner')).toHaveTextContent(
      /diblokir/
    );
  });

  it('seeds simulated nearby scenario with badge and exits simulation when real GPS starts', async () => {
    const mockRemove = jest.fn();
    mockedLocation.getForegroundPermissionsAsync.mockResolvedValue({
      granted: true,
      canAskAgain: true,
      expires: 'never',
      status: Location.PermissionStatus.GRANTED,
    });
    mockedLocation.watchPositionAsync.mockResolvedValue({ remove: mockRemove });

    const { unmount } = await render(<App />);

    expect(screen.queryByTestId('simulation-badge')).toBeNull();
    await fireEvent.press(screen.getByTestId('simulate-nearby-button'));

    expect(screen.getByTestId('simulation-badge')).toHaveTextContent(
      'Mode Simulasi'
    );
    expect(useCivicStore.getState().reports).toHaveLength(3);
    await openReportsTab();
    expect(screen.getByText('Laporan Infrastruktur (3)')).toBeTruthy();
    expect(screen.getByTestId('report-card-sim-rep-001')).toBeTruthy();
    expect(useCivicStore.getState().isSimulated).toBe(true);
    expect(useCivicStore.getState().selectedReportId).toBe('sim-rep-001');

    // Turning real GPS back on exits simulation mode automatically
    await fireEvent.press(screen.getByTestId('bottom-tab-home'));
    await fireEvent.press(screen.getByTestId('tracking-toggle-button'));

    await waitFor(() => {
      expect(mockedLocation.watchPositionAsync).toHaveBeenCalledTimes(1);
    });

    expect(useCivicStore.getState().isSimulated).toBe(false);
    expect(screen.queryByTestId('simulation-badge')).toBeNull();
    expect(screen.getByTestId('gps-status-text')).toHaveTextContent('GPS aktif');

    await fireEvent.press(screen.getByTestId('reset-data-button'));
    expect(useCivicStore.getState().reports).toHaveLength(
      INITIAL_CIVIC_REPORTS.length
    );
    await openReportsTab();
    expect(
      screen.getByText(`Laporan Infrastruktur (${INITIAL_CIVIC_REPORTS.length})`)
    ).toBeTruthy();
    expect(screen.getByTestId('report-card-rep-001')).toBeTruthy();
    expect(useCivicStore.getState().selectedReportId).toBeNull();

    await unmount();
    expect(mockRemove).toHaveBeenCalled();
  });

  it('applies green/white button states, accessibility props, and Reset feedback banner', async () => {
    jest.useFakeTimers();
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
    await render(<App />);

    const gpsBtn = screen.getByTestId('tracking-toggle-button');
    const simBtn = screen.getByTestId('simulate-nearby-button');
    const resetBtn = screen.getByTestId('reset-data-button');

    expect(gpsBtn.props.accessibilityLabel).toBe('Aktifkan pelacakan GPS');
    expect(gpsBtn.props.accessibilityState).toEqual({ selected: false });
    expect(StyleSheet.flatten(gpsBtn.props.style).backgroundColor).toBe(
      LIGHT_THEME.inactiveButtonBg
    );
    expect(StyleSheet.flatten(simBtn.props.style).backgroundColor).toBe(
      LIGHT_THEME.inactiveButtonBg
    );
    expect(StyleSheet.flatten(resetBtn.props.style).backgroundColor).toBe(
      LIGHT_THEME.inactiveButtonBg
    );

    // Active controls use the blue brand color.
    await fireEvent.press(simBtn);
    expect(
      StyleSheet.flatten(screen.getByTestId('simulate-nearby-button').props.style)
        .backgroundColor
    ).toBe(LIGHT_THEME.accent);
    expect(
      screen.getByTestId('simulate-nearby-button').props.accessibilityState
    ).toEqual({ selected: true });

    // Pressing Reset turns it green briefly and shows feedback message
    await fireEvent.press(resetBtn);
    expect(
      StyleSheet.flatten(screen.getByTestId('reset-data-button').props.style)
        .backgroundColor
    ).toBe(LIGHT_THEME.activeGreen);
    expect(screen.getByTestId('reset-feedback-banner')).toHaveTextContent(
      /Data contoh dikembalikan; laporan Anda tetap tersimpan/
    );

    await act(async () => {
      jest.advanceTimersByTime(1300);
    });
    expect(
      StyleSheet.flatten(screen.getByTestId('reset-data-button').props.style)
        .backgroundColor
    ).toBe(LIGHT_THEME.inactiveButtonBg);
    // Banner stays visible at 1.3s and auto-dismisses at 3s
    expect(screen.getByTestId('reset-feedback-banner')).toHaveTextContent(
      /Data contoh dikembalikan; laporan Anda tetap tersimpan/
    );

    await act(async () => {
      jest.advanceTimersByTime(1800);
    });
    expect(screen.queryByTestId('reset-feedback-banner')).toBeNull();

    // Toolbar buttons stay in one equal-width row
    const toolbarRowStyle = StyleSheet.flatten(
      screen.getByTestId('toolbar-row').props.style
    );
    expect(toolbarRowStyle.flexDirection).toBe('row');
    expect(toolbarRowStyle.flexWrap).not.toBe('wrap');
    expect(
      StyleSheet.flatten(screen.getByTestId('tracking-toggle-button').props.style)
        .flex
    ).toBe(1);
    expect(
      StyleSheet.flatten(screen.getByTestId('simulate-nearby-button').props.style)
        .flex
    ).toBe(1);
    expect(
      StyleSheet.flatten(screen.getByTestId('reset-data-button').props.style).flex
    ).toBe(1);
  });

  it('shows an offline tile banner and retries OSM tiles after WebView errors', async () => {
    await render(<App />);
    await openFullscreenMap();

    await act(async () => {
      mockWebViewOnMessage?.({
        nativeEvent: { data: JSON.stringify({ type: 'tile-offline' }) },
      });
    });
    expect(screen.getByTestId('map-tile-offline-banner')).toHaveTextContent(
      /Tile peta offline/
    );
    await fireEvent.press(screen.getByTestId('retry-map-tiles-button'));
    expect(mockWebViewInjectJavaScript).toHaveBeenCalledWith(
      'window.retryCivicMapTiles(); true;'
    );
  });

  it('shows the selectable radar fallback if the Leaflet WebView fails', async () => {
    await render(<App />);
    await openFullscreenMap();

    await act(async () => {
      mockWebViewOnMessage?.({
        nativeEvent: { data: JSON.stringify({ type: 'map-error' }) },
      });
    });

    expect(screen.getByTestId('civic-map-fallback')).toBeTruthy();
    await fireEvent.press(
      screen.getByLabelText('Fokus laporan Jalan Berlubang Jalur Utama')
    );
    expect(useCivicStore.getState().selectedReportId).toBe('rep-001');
  });

  it('keeps theme controls in Profile and applies the selected theme to map tiles', async () => {
    const colorSchemeSpy = jest
      .spyOn(ReactNative, 'useColorScheme')
      .mockReturnValue('dark');

    try {
      await render(<App />);
      await openFullscreenMap();

      // Initial render follows system dark scheme
      expect(
        StyleSheet.flatten(screen.getByTestId('civic-pulse-root').props.style)
          .backgroundColor
      ).toBe(DARK_THEME.background);
      expect(screen.queryByTestId('theme-toggle-button')).toBeNull();
      const mapView = screen.getByTestId('civic-map-view');
      const mapHtml = mapView.props.accessibilityHint;
      expect(mapHtml).toContain(
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
      );
      expect(mapHtml).toContain('.civic-dark-map .leaflet-tile');
      expect(
        mockWebViewInjectJavaScript.mock.calls.some(([script]) =>
          script.includes(DARK_THEME.selectedMarkerBg) &&
          script.includes('"themeMode":"dark"')
        )
      ).toBe(true);

      await fireEvent.press(screen.getByTestId('close-fullscreen-map-button'));
      await fireEvent.press(screen.getByTestId('bottom-tab-profile'));
      await waitFor(() =>
        expect(screen.queryByTestId('profile-identity-loading')).toBeNull()
      );
      await fireEvent.press(screen.getByTestId('profile-theme-light'));
      expect(useCivicStore.getState().themePreference).toBe('light');
      expect(
        StyleSheet.flatten(screen.getByTestId('civic-pulse-root').props.style)
          .backgroundColor
      ).toBe(LIGHT_THEME.background);
      await fireEvent.press(screen.getByTestId('profile-theme-dark'));
      expect(useCivicStore.getState().themePreference).toBe('dark');
      expect(screen.queryByTestId('theme-toggle-button')).toBeNull();
      expect(
        StyleSheet.flatten(screen.getByTestId('civic-pulse-root').props.style)
          .backgroundColor
      ).toBe(DARK_THEME.background);
    } finally {
      colorSchemeSpy.mockRestore();
    }
  });
});
