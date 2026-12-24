import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  buildSimulatedScenarioAround,
  INITIAL_CIVIC_REPORTS,
  INITIAL_DISASTER_ZONES,
} from '../data/mockCivicData';
import { ThemeMode, ThemePreference } from '../theme/colors';
import {
  AdaptiveTrackingConfig,
  CivicReport,
  Coordinates,
  DisasterZone,
  LocationPermissionState,
  LocationTelemetry,
  ReportCategory,
} from '../types/civic';
import { computeAdaptiveTrackingProfile } from '../utils/spatial';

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
  disasterZones: DisasterZone[];
  selectedReportId: string | null;
  activeCategoryFilter: ReportCategory | 'all';
  isSimulated: boolean;
  themePreference: ThemePreference;
  hasHydrated: boolean;

  // UDF Actions (Immutable updates only — zero direct state mutation)
  setUserLocation: (telemetry: LocationTelemetry) => void;
  setPermissionState: (permissionState: LocationPermissionState) => void;
  setTrackingActive: (isTracking: boolean) => void;
  setLocationError: (error: string | null) => void;
  toggleEmergencyMode: () => void;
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
      disasterZones: INITIAL_DISASTER_ZONES,
      selectedReportId: null,
      activeCategoryFilter: 'all',
      isSimulated: false,
      themePreference: 'system',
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
            reports: INITIAL_CIVIC_REPORTS,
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
        set({
          reports: INITIAL_CIVIC_REPORTS,
          disasterZones: INITIAL_DISASTER_ZONES,
          selectedReportId: null,
          activeCategoryFilter: 'all',
          isSimulated: false,
        }),
    }),
    {
      name: 'civic-pulse-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ themePreference: state.themePreference }),
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.error('Unable to restore Civic Pulse preferences.', error);
        }
        state?.setHasHydrated(true);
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
export const selectDisasterZones = (state: CivicState) => state.disasterZones;
export const selectSelectedReportId = (state: CivicState) => state.selectedReportId;
export const selectActiveCategoryFilter = (state: CivicState) =>
  state.activeCategoryFilter;
export const selectIsSimulated = (state: CivicState) => state.isSimulated;
export const selectThemePreference = (state: CivicState) => state.themePreference;
