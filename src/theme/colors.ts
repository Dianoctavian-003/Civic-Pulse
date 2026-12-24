import type { MapStyleElement } from 'react-native-maps';
import type { DisasterZone, ReportCategory, ReportSeverity } from '../types/civic';

export type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'system' | ThemeMode;

export interface SeverityColorToken {
  bg: string;
  text: string;
}

export interface ZoneColorToken {
  fill: string;
  stroke: string;
}

export interface ThemeColors {
  mode: ThemeMode;
  statusBarStyle: 'dark' | 'light';
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceSelected: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  activeGreen: string;
  activeGreenBorder: string;
  activeGreenText: string;
  inactiveButtonBg: string;
  inactiveButtonBorder: string;
  inactiveButtonText: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  dangerSolid: string;
  dangerSolidText: string;
  warningBg: string;
  warningBorder: string;
  warningText: string;
  safeBg: string;
  safeBorder: string;
  safeText: string;
  overlayBg: string;
  overlayText: string;
  markerBorder: string;
  selectedMarkerRing: string;
  selectedMarkerBg: string;
  userMarkerHalo: string;
  userMarkerCore: string;
  categoryColors: Record<ReportCategory, string>;
  severityColors: Record<ReportSeverity, string>;
  severityBadges: Record<ReportSeverity, SeverityColorToken>;
  zoneColors: Record<DisasterZone['riskLevel'], ZoneColorToken>;
  mapStyle: MapStyleElement[];
  tileUrlTemplate: string;
  tileProbeUrl: string;
  shadowColor: string;
  recenterBg: string;
  recenterIcon: string;
  statusInactiveDot: string;
}

export const DARK_MAP_STYLE: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#cbd5e1' }] },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#334155' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#1e293b' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#475569' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#0c4a6e' }],
  },
  {
    featureType: 'poi',
    elementType: 'geometry',
    stylers: [{ color: '#243044' }],
  },
  {
    featureType: 'transit',
    elementType: 'geometry',
    stylers: [{ color: '#293548' }],
  },
];

export const LIGHT_THEME: ThemeColors = {
  mode: 'light',
  statusBarStyle: 'dark',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  surfaceSelected: '#F0FDFA',
  text: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#475569',
  border: '#CBD5E1',
  borderStrong: '#94A3B8',
  accent: '#0F766E',
  accentSoft: '#CCFBF1',
  accentText: '#115E59',
  activeGreen: '#15803D',
  activeGreenBorder: '#166534',
  activeGreenText: '#FFFFFF',
  inactiveButtonBg: '#FFFFFF',
  inactiveButtonBorder: '#CBD5E1',
  inactiveButtonText: '#0F172A',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FCA5A5',
  dangerText: '#991B1B',
  dangerSolid: '#B91C1C',
  dangerSolidText: '#FFFFFF',
  warningBg: '#FEF3C7',
  warningBorder: '#F59E0B',
  warningText: '#92400E',
  safeBg: '#F0FDFA',
  safeBorder: '#5EEAD4',
  safeText: '#115E59',
  overlayBg: 'rgba(15, 23, 42, 0.88)',
  overlayText: '#F8FAFC',
  markerBorder: '#FFFFFF',
  selectedMarkerRing: '#FACC15',
  selectedMarkerBg: '#1D4ED8',
  userMarkerHalo: 'rgba(37, 99, 235, 0.28)',
  userMarkerCore: '#2563EB',
  categoryColors: {
    road_damage: '#EA580C',
    flooding: '#0284C7',
    broken_bridge: '#B91C1C',
    fallen_tree: '#15803D',
    streetlight_out: '#B45309',
    drainage_clog: '#0F766E',
  },
  severityColors: {
    low: '#0284C7',
    medium: '#B45309',
    high: '#C2410C',
    critical: '#B91C1C',
  },
  severityBadges: {
    low: { bg: '#E0F2FE', text: '#075985' },
    medium: { bg: '#FEF3C7', text: '#92400E' },
    high: { bg: '#FFEDD5', text: '#9A3412' },
    critical: { bg: '#FEE2E2', text: '#991B1B' },
  },
  zoneColors: {
    watch: { fill: 'rgba(2, 132, 199, 0.16)', stroke: '#0284C7' },
    advisory: { fill: 'rgba(217, 119, 6, 0.18)', stroke: '#B45309' },
    warning: { fill: 'rgba(234, 88, 12, 0.22)', stroke: '#C2410C' },
    evacuate: { fill: 'rgba(220, 38, 38, 0.26)', stroke: '#B91C1C' },
  },
  mapStyle: [],
  tileUrlTemplate: 'https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
  tileProbeUrl: 'https://basemaps.cartocdn.com/light_all/13/6607/4266.png',
  shadowColor: '#0F172A',
  recenterBg: 'rgba(255, 255, 255, 0.96)',
  recenterIcon: '#0F172A',
  statusInactiveDot: '#64748B',
};

export const DARK_THEME: ThemeColors = {
  mode: 'dark',
  statusBarStyle: 'light',
  background: '#0B1120',
  surface: '#162032',
  surfaceMuted: '#1E293B',
  surfaceSelected: '#134E4A',
  text: '#F8FAFC',
  textSecondary: '#E2E8F0',
  textMuted: '#CBD5E1',
  border: '#334155',
  borderStrong: '#475569',
  accent: '#14B8A6',
  accentSoft: '#134E4A',
  accentText: '#CCFBF1',
  activeGreen: '#16A34A',
  activeGreenBorder: '#22C55E',
  activeGreenText: '#FFFFFF',
  inactiveButtonBg: '#FFFFFF',
  inactiveButtonBorder: '#CBD5E1',
  inactiveButtonText: '#0F172A',
  dangerBg: '#450A0A',
  dangerBorder: '#F87171',
  dangerText: '#FECACA',
  dangerSolid: '#DC2626',
  dangerSolidText: '#FFFFFF',
  warningBg: '#451A03',
  warningBorder: '#FBBF24',
  warningText: '#FDE68A',
  safeBg: '#042F2E',
  safeBorder: '#2DD4BF',
  safeText: '#CCFBF1',
  overlayBg: 'rgba(15, 23, 42, 0.92)',
  overlayText: '#F8FAFC',
  markerBorder: '#0F172A',
  selectedMarkerRing: '#FEF08A',
  selectedMarkerBg: '#3B82F6',
  userMarkerHalo: 'rgba(96, 165, 250, 0.35)',
  userMarkerCore: '#60A5FA',
  categoryColors: {
    road_damage: '#FB923C',
    flooding: '#38BDF8',
    broken_bridge: '#F87171',
    fallen_tree: '#4ADE80',
    streetlight_out: '#FBBF24',
    drainage_clog: '#2DD4BF',
  },
  severityColors: {
    low: '#38BDF8',
    medium: '#FBBF24',
    high: '#FB923C',
    critical: '#F87171',
  },
  severityBadges: {
    low: { bg: '#0C4A6E', text: '#E0F2FE' },
    medium: { bg: '#78350F', text: '#FEF3C7' },
    high: { bg: '#7C2D12', text: '#FFEDD5' },
    critical: { bg: '#7F1D1D', text: '#FEE2E2' },
  },
  zoneColors: {
    watch: { fill: 'rgba(56, 189, 248, 0.22)', stroke: '#38BDF8' },
    advisory: { fill: 'rgba(251, 191, 36, 0.22)', stroke: '#FBBF24' },
    warning: { fill: 'rgba(251, 146, 60, 0.26)', stroke: '#FB923C' },
    evacuate: { fill: 'rgba(248, 113, 113, 0.30)', stroke: '#F87171' },
  },
  mapStyle: DARK_MAP_STYLE,
  tileUrlTemplate: 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
  tileProbeUrl: 'https://basemaps.cartocdn.com/dark_all/13/6607/4266.png',
  shadowColor: '#000000',
  recenterBg: 'rgba(30, 41, 59, 0.96)',
  recenterIcon: '#F8FAFC',
  statusInactiveDot: '#94A3B8',
};

export function resolveThemeColors(
  preference: ThemePreference,
  systemScheme: 'light' | 'dark' | null | undefined
): ThemeColors {
  const effectiveMode: ThemeMode =
    preference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;
  return effectiveMode === 'dark' ? DARK_THEME : LIGHT_THEME;
}
