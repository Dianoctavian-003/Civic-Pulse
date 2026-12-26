export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface LocationTelemetry {
  coords: Coordinates;
  accuracy: number | null;
  altitude: number | null;
  speed: number | null; // meters per second
  heading: number | null;
  timestamp: number;
}

export type TrackingMode = 'stationary' | 'walking' | 'transit' | 'emergency';

export interface AdaptiveTrackingConfig {
  mode: TrackingMode;
  distanceInterval: number; // meters
  timeInterval: number; // milliseconds
  label: string;
}

export type LocationPermissionState =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'blocked';

export type ReportCategory =
  | 'road_damage'
  | 'flooding'
  | 'broken_bridge'
  | 'fallen_tree'
  | 'streetlight_out'
  | 'drainage_clog'
  | 'landslide'
  | 'waste_accumulation'
  | 'facility_damage'
  | 'other';

export type LocalNotificationKind =
  | 'report_saved'
  | 'report_status_changed'
  | 'geofence_entered'
  | 'geofence_exited'
  | 'connection_offline'
  | 'connection_online';

export type LocalNotificationPreferences = Record<LocalNotificationKind, boolean>;

export interface LocalNotification {
  id: string;
  kind: LocalNotificationKind;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

export type ReportSeverity = 'low' | 'medium' | 'high' | 'critical';

export type ReportStatus = 'pending' | 'verified' | 'in_progress' | 'resolved';
export type UserReportStatus = 'pending' | 'in_progress' | 'resolved';

export interface CivicReport {
  id: string;
  title: string;
  description: string;
  category: ReportCategory;
  severity: ReportSeverity;
  status: ReportStatus;
  coordinate: Coordinates;
  address: string;
  locationName?: string;
  reportedAt: string;
  reporterName: string;
  upvotes: number;
  photoUri?: string;
}

export interface CommunityReport {
  id: string;
  title: string;
  description: string;
  category: ReportCategory;
  severity: ReportSeverity;
  status: ReportStatus;
  coordinate: Coordinates;
  reportedAt: string;
}

export interface ReportWithDistance extends CivicReport {
  distanceMeters: number | null;
}

export type HazardType = 'flood' | 'landslide' | 'seismic' | 'fire';

export type RiskLevel = 'watch' | 'advisory' | 'warning' | 'evacuate';

export interface DisasterZone {
  id: string;
  name: string;
  hazardType: HazardType;
  riskLevel: RiskLevel;
  center: Coordinates;
  radiusMeters: number;
  updatedAt: string;
  advisoryMessage: string;
}

export interface GeofenceAlert {
  zone: DisasterZone;
  distanceFromCenterMeters: number;
  isInside: boolean;
  distanceToBoundaryMeters: number;
}
