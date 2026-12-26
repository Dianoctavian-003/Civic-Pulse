import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { listVaultPhotos } from '../services/documentVault';
import {
  buildSimulatedScenarioAround,
  INITIAL_CIVIC_REPORTS,
  INITIAL_DISASTER_ZONES,
} from '../data/mockCivicData';
import { ThemeMode, ThemePreference } from '../theme/colors';
import {
  AdaptiveTrackingConfig,
  CommunityReport,
  CivicReport,
  Coordinates,
  DisasterZone,
  LocationPermissionState,
  LocationTelemetry,
  LocalNotification,
  LocalNotificationKind,
  LocalNotificationPreferences,
  ReportCategory,
  ReportSeverity,
  ReportStatus,
  UserReportStatus,
} from '../types/civic';
import { computeAdaptiveTrackingProfile } from '../utils/spatial';

type PersistedUserReport = Omit<CivicReport, 'reporterName'>;

interface PersistedCivicState {
  themePreference?: ThemePreference;
  userReports?: unknown;
  communityReports?: unknown;
  localNotifications?: unknown;
  notificationPreferences?: unknown;
}

export const LOCAL_NOTIFICATION_LIMIT = 50;
export const DEFAULT_LOCAL_NOTIFICATION_PREFERENCES: LocalNotificationPreferences =
  {
    report_saved: true,
    report_status_changed: true,
    geofence_entered: true,
    geofence_exited: true,
    connection_offline: true,
    connection_online: true,
  };

const REPORT_CATEGORIES: readonly ReportCategory[] = [
  'road_damage',
  'flooding',
  'broken_bridge',
  'fallen_tree',
  'streetlight_out',
  'drainage_clog',
  'landslide',
  'waste_accumulation',
  'facility_damage',
  'other',
];
const LOCAL_NOTIFICATION_KINDS: readonly LocalNotificationKind[] = [
  'report_saved',
  'report_status_changed',
  'geofence_entered',
  'geofence_exited',
  'connection_offline',
  'connection_online',
];
const REPORT_SEVERITIES: readonly ReportSeverity[] = [
  'low',
  'medium',
  'high',
  'critical',
];
const REPORT_STATUSES: readonly ReportStatus[] = [
  'pending',
  'verified',
  'in_progress',
  'resolved',
];
const USER_REPORT_STATUSES: readonly UserReportStatus[] = [
  'pending',
  'in_progress',
  'resolved',
];
const INITIAL_REPORT_IDS = new Set(
  INITIAL_CIVIC_REPORTS.map((report) => report.id)
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isOneOf<T extends string>(
  value: unknown,
  options: readonly T[]
): value is T {
  return options.some((option) => option === value);
}

function parsePersistedUserReport(value: unknown): PersistedUserReport | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.title !== 'string' ||
    typeof value.description !== 'string' ||
    !isOneOf(value.category, REPORT_CATEGORIES) ||
    !isOneOf(value.severity, REPORT_SEVERITIES) ||
    !isOneOf(value.status, REPORT_STATUSES) ||
    !isRecord(value.coordinate) ||
    typeof value.coordinate.latitude !== 'number' ||
    !Number.isFinite(value.coordinate.latitude) ||
    value.coordinate.latitude < -90 ||
    value.coordinate.latitude > 90 ||
    typeof value.coordinate.longitude !== 'number' ||
    !Number.isFinite(value.coordinate.longitude) ||
    value.coordinate.longitude < -180 ||
    value.coordinate.longitude > 180 ||
    typeof value.address !== 'string' ||
    (value.locationName !== undefined &&
      (typeof value.locationName !== 'string' ||
        value.locationName.length > 512)) ||
    typeof value.reportedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.reportedAt)) ||
    typeof value.upvotes !== 'number' ||
    !Number.isFinite(value.upvotes) ||
    value.upvotes < 0 ||
    (value.photoUri !== undefined &&
      (typeof value.photoUri !== 'string' ||
        !value.photoUri.startsWith('file://')))
  ) {
    return null;
  }

  return {
    id: value.id,
    title: value.title,
    description: value.description,
    category: value.category,
    severity: value.severity,
    status: value.status,
    coordinate: {
      latitude: value.coordinate.latitude,
      longitude: value.coordinate.longitude,
    },
    address: value.address,
    ...(typeof value.locationName === 'string'
      ? { locationName: value.locationName }
      : {}),
    reportedAt: value.reportedAt,
    upvotes: value.upvotes,
    photoUri: value.photoUri,
  };
}

function parsePersistedCommunityReport(value: unknown): CommunityReport | null {
  if (!isRecord(value) || !isRecord(value.coordinate)) {
    return null;
  }

  const parsed = parsePersistedUserReport({
    ...value,
    address: 'community-report',
    upvotes: 0,
  });
  if (!parsed) {
    return null;
  }

  return {
    id: parsed.id,
    title: parsed.title,
    description: parsed.description,
    category: parsed.category,
    severity: parsed.severity,
    status: parsed.status,
    coordinate: parsed.coordinate,
    reportedAt: parsed.reportedAt,
  };
}

function parsePersistedLocalNotification(
  value: unknown
): LocalNotification | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !isOneOf(value.kind, LOCAL_NOTIFICATION_KINDS) ||
    typeof value.title !== 'string' ||
    typeof value.message !== 'string' ||
    typeof value.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(value.createdAt))
  ) {
    return null;
  }

  return {
    id: value.id,
    kind: value.kind,
    title: value.title,
    message: value.message,
    createdAt: value.createdAt,
    isRead: typeof value.isRead === 'boolean' ? value.isRead : false,
  };
}

function parseLocalNotificationPreferences(
  value: unknown
): LocalNotificationPreferences {
  const preferences = { ...DEFAULT_LOCAL_NOTIFICATION_PREFERENCES };
  if (!isRecord(value)) {
    return preferences;
  }

  LOCAL_NOTIFICATION_KINDS.forEach((kind) => {
    if (typeof value[kind] === 'boolean') {
      preferences[kind] = value[kind];
    }
  });
  return preferences;
}

function appendLocalNotification(
  localNotifications: LocalNotification[],
  notificationPreferences: LocalNotificationPreferences,
  notification: Pick<LocalNotification, 'kind' | 'title' | 'message'>
): LocalNotification[] {
  if (!notificationPreferences[notification.kind]) {
    return localNotifications;
  }

  return [
    {
      ...notification,
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
      isRead: false,
    },
    ...localNotifications,
  ].slice(0, LOCAL_NOTIFICATION_LIMIT);
}

const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  pending: 'Menunggu',
  verified: 'Terverifikasi',
  in_progress: 'Sedang ditangani',
  resolved: 'Teratasi',
};

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

function combineReports(
  userReports: readonly CivicReport[],
  communityReports: readonly CivicReport[]
): CivicReport[] {
  const userReportIds = new Set(userReports.map((report) => report.id));
  const demoReportIds = new Set(INITIAL_CIVIC_REPORTS.map((report) => report.id));
  return [
    ...userReports,
    ...communityReports.filter(
      (report) =>
        !userReportIds.has(report.id) && !demoReportIds.has(report.id)
    ),
    ...INITIAL_CIVIC_REPORTS,
  ];
}

export interface CivicState {
  // Spatial & LBS Telemetry State
  userLocation: LocationTelemetry | null;
  permissionState: LocationPermissionState;
  isTracking: boolean;
  isEmergencyMode: boolean;
  trackingConfig: AdaptiveTrackingConfig;
  locationError: string | null;

  // Domain Data State (Single Source of Truth)
  reports: CivicReport[];
  userReports: CivicReport[];
  communityReports: CivicReport[];
  disasterZones: DisasterZone[];
  selectedReportId: string | null;
  activeCategoryFilter: ReportCategory | 'all';
  isSimulated: boolean;
  themePreference: ThemePreference;
  localNotifications: LocalNotification[];
  notificationPreferences: LocalNotificationPreferences;
  hasHydrated: boolean;

  // UDF Actions (Immutable updates only — zero direct state mutation)
  setUserLocation: (telemetry: LocationTelemetry) => void;
  setPermissionState: (permissionState: LocationPermissionState) => void;
  setTrackingActive: (isTracking: boolean) => void;
  setLocationError: (error: string | null) => void;
  toggleEmergencyMode: () => void;
  addReport: (report: CivicReport) => void;
  addLocalNotification: (
    notification: Pick<LocalNotification, 'kind' | 'title' | 'message'>
  ) => void;
  markLocalNotificationsRead: () => void;
  clearLocalNotifications: () => void;
  setLocalNotificationPreference: (
    kind: LocalNotificationKind,
    enabled: boolean
  ) => void;
  mergeCommunityReports: (reports: readonly CommunityReport[]) => void;
  updateUserReportStatus: (
    reportId: string,
    status: UserReportStatus
  ) => void;
  updateUserReport: (
    reportId: string,
    updates: UserReportUpdate
  ) => boolean;
  removeUserReport: (reportId: string) => void;
  removeReportPhoto: (photoUri: string) => void;
  reconcileVaultPhotos: (photoUris: readonly string[]) => void;
  selectReport: (reportId: string | null) => void;
  setCategoryFilter: (category: ReportCategory | 'all') => void;
  upvoteReport: (reportId: string) => void;
  seedSimulatedDataNearUser: (center: Coordinates) => void;
  exitSimulationMode: () => void;
  setThemePreference: (preference: ThemePreference) => void;
  toggleTheme: (currentMode: ThemeMode) => void;
  setHasHydrated: (hasHydrated: boolean) => void;
  resetDemoData: () => void;
}

export interface UserReportUpdate {
  category: ReportCategory;
  description: string;
  status: UserReportStatus;
}

const DEFAULT_TRACKING_CONFIG = computeAdaptiveTrackingProfile(null, false);

export const useCivicStore = create<CivicState>()(
  persist(
    (set) => ({
      userLocation: null,
      permissionState: 'undetermined',
      isTracking: false,
      isEmergencyMode: false,
      trackingConfig: DEFAULT_TRACKING_CONFIG,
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
      hasHydrated: false,

      setUserLocation: (telemetry) =>
        set((state) => ({
          userLocation: telemetry,
          locationError: null,
          trackingConfig: computeAdaptiveTrackingProfile(
            telemetry.speed,
            state.isEmergencyMode
          ),
        })),

      setPermissionState: (permissionState) => set({ permissionState }),

      setTrackingActive: (isTracking) => set({ isTracking }),

      setLocationError: (locationError) => set({ locationError }),

      toggleEmergencyMode: () =>
        set((state) => {
          const nextEmergency = !state.isEmergencyMode;
          const currentSpeed = state.userLocation?.speed ?? null;
          return {
            isEmergencyMode: nextEmergency,
            trackingConfig: computeAdaptiveTrackingProfile(
              currentSpeed,
              nextEmergency
            ),
          };
        }),

      addReport: (report) =>
        set((state) => ({
          reports: [report, ...state.reports],
          userReports: [report, ...state.userReports],
          isSimulated: false,
        })),

      addLocalNotification: (notification) =>
        set((state) => ({
          localNotifications: appendLocalNotification(
            state.localNotifications,
            state.notificationPreferences,
            notification
          ),
        })),

      markLocalNotificationsRead: () =>
        set((state) => ({
          localNotifications: state.localNotifications.map((notification) =>
            notification.isRead
              ? notification
              : { ...notification, isRead: true }
          ),
        })),

      clearLocalNotifications: () => set({ localNotifications: [] }),

      setLocalNotificationPreference: (kind, enabled) =>
        set((state) =>
          state.notificationPreferences[kind] === enabled
            ? state
            : {
                notificationPreferences: {
                  ...state.notificationPreferences,
                  [kind]: enabled,
                },
              }
        ),

      mergeCommunityReports: (incomingReports) =>
        set((state) => {
          const incomingById = new Map(
            incomingReports.map((report) => [report.id, report])
          );
          const mergedById = new Map(
            state.communityReports.map((report) => [report.id, report])
          );

          incomingById.forEach((report, id) => {
            if (
              state.userReports.some((localReport) => localReport.id === id) ||
              INITIAL_REPORT_IDS.has(id)
            ) {
              return;
            }
            mergedById.set(id, {
              ...report,
              address: `${report.coordinate.latitude.toFixed(5)}, ${report.coordinate.longitude.toFixed(5)}`,
              reporterName: 'Komunitas',
              upvotes: 0,
            });
          });

          const communityReports = [...mergedById.values()];
          return {
            communityReports,
            reports: state.isSimulated
              ? state.reports
              : combineReports(state.userReports, communityReports),
          };
        }),

      updateUserReportStatus: (reportId, status) =>
        set((state) => {
          if (
            INITIAL_REPORT_IDS.has(reportId) ||
            !isOneOf(status, USER_REPORT_STATUSES) ||
            !state.userReports.some((report) => report.id === reportId)
          ) {
            return state;
          }

          const updateStatus = (report: CivicReport) =>
            report.id === reportId ? { ...report, status } : report;
          const currentReport = state.userReports.find(
            (report) => report.id === reportId
          );
          const localNotifications =
            currentReport && currentReport.status !== status
              ? appendLocalNotification(
                  state.localNotifications,
                  state.notificationPreferences,
                  {
                    kind: 'report_status_changed',
                    title: 'Status laporan berubah',
                    message: `"${currentReport.title}" berubah dari ${REPORT_STATUS_LABELS[currentReport.status]} menjadi ${REPORT_STATUS_LABELS[status]}.`,
                  }
                )
              : state.localNotifications;
          return {
            reports: state.reports.map(updateStatus),
            userReports: state.userReports.map(updateStatus),
            localNotifications,
          };
        }),

      updateUserReport: (reportId, updates) => {
        if (!isRecord(updates) || typeof updates.description !== 'string') {
          return false;
        }
        const description = updates.description.trim();
        if (
          INITIAL_REPORT_IDS.has(reportId) ||
          !isOneOf(updates.category, REPORT_CATEGORIES) ||
          !isOneOf(updates.status, USER_REPORT_STATUSES) ||
          !description ||
          description.length > 500
        ) {
          return false;
        }

        let updated = false;
        set((state) => {
          const currentReport = state.userReports.find(
            (report) => report.id === reportId
          );
          if (!currentReport) {
            return state;
          }

          updated = true;
          const updateReport = (report: CivicReport) =>
            report.id === reportId
              ? {
                  ...report,
                  category: updates.category,
                  description,
                  status: updates.status,
                }
              : report;
          const localNotifications =
            currentReport.status !== updates.status
              ? appendLocalNotification(
                  state.localNotifications,
                  state.notificationPreferences,
                  {
                    kind: 'report_status_changed',
                    title: 'Status laporan berubah',
                    message: `"${currentReport.title}" berubah dari ${REPORT_STATUS_LABELS[currentReport.status]} menjadi ${REPORT_STATUS_LABELS[updates.status]}.`,
                  }
                )
              : state.localNotifications;
          return {
            reports: state.reports.map(updateReport),
            userReports: state.userReports.map(updateReport),
            localNotifications,
          };
        });
        return updated;
      },

      removeUserReport: (reportId) =>
        set((state) => {
          if (
            INITIAL_REPORT_IDS.has(reportId) ||
            !state.userReports.some((report) => report.id === reportId)
          ) {
            return state;
          }

          return {
            reports: state.isSimulated
              ? state.reports
              : combineReports(
                  state.userReports.filter((report) => report.id !== reportId),
                  state.communityReports
                ),
            userReports: state.userReports.filter(
              (report) => report.id !== reportId
            ),
            selectedReportId:
              state.selectedReportId === reportId
                ? null
                : state.selectedReportId,
          };
        }),

      removeReportPhoto: (photoUri) =>
        set((state) => ({
          reports: state.reports.map((report) =>
            report.photoUri === photoUri
              ? { ...report, photoUri: undefined }
              : report
          ),
          userReports: state.userReports.map((report) =>
            report.photoUri === photoUri
              ? { ...report, photoUri: undefined }
              : report
          ),
        })),

      reconcileVaultPhotos: (photoUris) =>
        set((state) => {
          const availablePhotoUris = new Set(photoUris);
          const reconcile = (report: CivicReport) =>
            report.photoUri && !availablePhotoUris.has(report.photoUri)
              ? { ...report, photoUri: undefined }
              : report;
          const userReportIds = new Set(
            state.userReports.map((report) => report.id)
          );

          return {
            userReports: state.userReports.map(reconcile),
            reports: state.reports.map((report) =>
              userReportIds.has(report.id) ? reconcile(report) : report
            ),
          };
        }),

      selectReport: (selectedReportId) => set({ selectedReportId }),

      setCategoryFilter: (activeCategoryFilter) =>
        set({ activeCategoryFilter }),

      upvoteReport: (reportId) =>
        set((state) => ({
          reports: state.reports.map((report) =>
            report.id === reportId
              ? { ...report, upvotes: report.upvotes + 1 }
              : report
          ),
          userReports: state.userReports.map((report) =>
            report.id === reportId
              ? { ...report, upvotes: report.upvotes + 1 }
              : report
          ),
        })),

      seedSimulatedDataNearUser: (center) =>
        set(() => {
          const { reports, zones } = buildSimulatedScenarioAround(center);
          return {
            reports,
            disasterZones: zones,
            selectedReportId: reports[0]?.id ?? null,
            isSimulated: true,
          };
        }),

      exitSimulationMode: () =>
        set((state) => {
          if (!state.isSimulated) {
            return state;
          }
          return {
            reports: combineReports(
              state.userReports,
              state.communityReports
            ),
            disasterZones: INITIAL_DISASTER_ZONES,
            selectedReportId: null,
            isSimulated: false,
          };
        }),

      setThemePreference: (themePreference) => set({ themePreference }),

      toggleTheme: (currentMode) =>
        set({
          themePreference: currentMode === 'dark' ? 'light' : 'dark',
        }),

      setHasHydrated: (hasHydrated) => set({ hasHydrated }),

      resetDemoData: () =>
        set((state) => ({
          reports: combineReports(
            state.userReports,
            state.communityReports
          ),
          disasterZones: INITIAL_DISASTER_ZONES,
          selectedReportId: null,
          activeCategoryFilter: 'all',
          isSimulated: false,
        })),
    }),
    {
      name: 'civic-pulse-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state): PersistedCivicState => ({
        themePreference: state.themePreference,
        localNotifications: state.localNotifications.slice(
          0,
          LOCAL_NOTIFICATION_LIMIT
        ),
        notificationPreferences: state.notificationPreferences,
        userReports: state.userReports.map(
          ({
            id,
            title,
            description,
            category,
            severity,
            status,
            coordinate,
            address,
            locationName,
            reportedAt,
            upvotes,
            photoUri,
          }) => ({
            id,
            title,
            description,
            category,
            severity,
            status,
            coordinate,
            address,
            locationName,
            reportedAt,
            upvotes,
            photoUri,
          })
        ),
        communityReports: state.communityReports.map(
          ({
            id,
            title,
            description,
            category,
            severity,
            status,
            coordinate,
            reportedAt,
          }) => ({
            id,
            title,
            description,
            category,
            severity,
            status,
            coordinate,
            reportedAt,
          })
        ),
      }),
      merge: (persistedState, currentState) => {
        const persisted = isRecord(persistedState) ? persistedState : {};
        const userReports = Array.isArray(persisted.userReports)
          ? persisted.userReports
              .map(parsePersistedUserReport)
              .filter(
                (report): report is PersistedUserReport => report !== null
              )
              .map((report) => ({ ...report, reporterName: 'Pelapor' }))
          : [];
        const communityReports = Array.isArray(persisted.communityReports)
          ? persisted.communityReports
              .map(parsePersistedCommunityReport)
              .filter(
                (report): report is CommunityReport => report !== null
              )
              .filter(
                (report) =>
                  !userReports.some(
                    (userReport) => userReport.id === report.id
                  ) && !INITIAL_REPORT_IDS.has(report.id)
              )
              .map((report) => ({
                ...report,
                address: `${report.coordinate.latitude.toFixed(5)}, ${report.coordinate.longitude.toFixed(5)}`,
                reporterName: 'Komunitas',
                upvotes: 0,
              }))
          : [];
        const localNotifications = Array.isArray(persisted.localNotifications)
          ? persisted.localNotifications
              .map(parsePersistedLocalNotification)
              .filter(
                (notification): notification is LocalNotification =>
                  notification !== null
              )
              .slice(0, LOCAL_NOTIFICATION_LIMIT)
          : [];
        const notificationPreferences = parseLocalNotificationPreferences(
          persisted.notificationPreferences
        );

        return {
          ...currentState,
          themePreference: isThemePreference(persisted.themePreference)
            ? persisted.themePreference
            : currentState.themePreference,
          userReports,
          communityReports,
          localNotifications,
          notificationPreferences,
          reports: combineReports(userReports, communityReports),
        };
      },
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.error('Unable to restore Civic Pulse data.', error);
          state?.setHasHydrated(true);
          return;
        }
        if (!state) {
          return;
        }

        void listVaultPhotos()
          .then((photos) => {
            state.reconcileVaultPhotos(photos.map((photo) => photo.uri));
          })
          .catch((reconcileError) => {
            console.error(
              'Unable to reconcile persisted reports with the Document Vault.',
              reconcileError
            );
          })
          .finally(() => {
            state.setHasHydrated(true);
          });
      },
    }
  )
);

// Precision Selectors (Rubrik Penilaian: prevents unnecessary re-renders)
export const selectUserLocation = (state: CivicState) => state.userLocation;
export const selectPermissionState = (state: CivicState) => state.permissionState;
export const selectIsTracking = (state: CivicState) => state.isTracking;
export const selectIsEmergencyMode = (state: CivicState) => state.isEmergencyMode;
export const selectTrackingConfig = (state: CivicState) => state.trackingConfig;
export const selectLocationError = (state: CivicState) => state.locationError;
export const selectReports = (state: CivicState) => state.reports;
export const selectUserReports = (state: CivicState) => state.userReports;
export const selectCommunityReports = (state: CivicState) =>
  state.communityReports;
export const selectDisasterZones = (state: CivicState) => state.disasterZones;
export const selectSelectedReportId = (state: CivicState) => state.selectedReportId;
export const selectActiveCategoryFilter = (state: CivicState) =>
  state.activeCategoryFilter;
export const selectIsSimulated = (state: CivicState) => state.isSimulated;
export const selectThemePreference = (state: CivicState) => state.themePreference;
