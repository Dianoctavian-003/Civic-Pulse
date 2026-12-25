import {
  createClient,
  RealtimeChannel,
  SupabaseClient,
} from '@supabase/supabase-js';
import {
  CommunityReport,
  ReportCategory,
  ReportSeverity,
  ReportStatus,
} from '../types/civic';

const REPORT_COLUMNS =
  'id,title,description,category,severity,status,latitude,longitude,reported_at';
const CATEGORIES: readonly ReportCategory[] = [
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
const SEVERITIES: readonly ReportSeverity[] = [
  'low',
  'medium',
  'high',
  'critical',
];
const STATUSES: readonly ReportStatus[] = [
  'pending',
  'verified',
  'in_progress',
  'resolved',
];

export type ReportFeedConnectionStatus =
  | 'SUBSCRIBED'
  | 'CHANNEL_ERROR'
  | 'TIMED_OUT'
  | 'CLOSED';

export interface ReportFeedService {
  fetchReports: () => Promise<CommunityReport[]>;
  subscribe: (
    onReport: (report: CommunityReport) => void,
    onStatus: (status: ReportFeedConnectionStatus, error?: Error) => void
  ) => () => void;
  publishReport: (report: CommunityReport) => Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isOneOf<T extends string>(
  value: unknown,
  options: readonly T[]
): value is T {
  return options.some((option) => option === value);
}

export function parseCommunityReportRow(
  value: unknown
): CommunityReport | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,64}$/.test(value.id) ||
    typeof value.title !== 'string' ||
    value.title.trim().length < 1 ||
    value.title.length > 120 ||
    typeof value.description !== 'string' ||
    value.description.trim().length < 1 ||
    value.description.length > 1000 ||
    !isOneOf(value.category, CATEGORIES) ||
    !isOneOf(value.severity, SEVERITIES) ||
    !isOneOf(value.status, STATUSES) ||
    typeof value.latitude !== 'number' ||
    !Number.isFinite(value.latitude) ||
    value.latitude < -90 ||
    value.latitude > 90 ||
    typeof value.longitude !== 'number' ||
    !Number.isFinite(value.longitude) ||
    value.longitude < -180 ||
    value.longitude > 180 ||
    typeof value.reported_at !== 'string' ||
    !Number.isFinite(Date.parse(value.reported_at))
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
      latitude: value.latitude,
      longitude: value.longitude,
    },
    reportedAt: value.reported_at,
  };
}

export function createReportFeedService(
  client: SupabaseClient
): ReportFeedService {
  return {
    async fetchReports() {
      const { data, error } = await client
        .from('reports')
        .select(REPORT_COLUMNS)
        .order('reported_at', { ascending: false })
        .limit(500);
      if (error) {
        throw error;
      }
      return (data ?? [])
        .map(parseCommunityReportRow)
        .filter((report): report is CommunityReport => report !== null);
    },

    subscribe(onReport, onStatus) {
      const channel: RealtimeChannel = client
        .channel('civic-pulse-reports')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'reports' },
          (payload) => {
            const report = parseCommunityReportRow(payload.new);
            if (report) {
              onReport(report);
            } else {
              console.error('Ignored an invalid report-feed event.');
            }
          }
        )
        .subscribe((status, error) => {
          onStatus(status, error);
        });

      return () => {
        void client
          .removeChannel(channel)
          .then((status) => {
            if (status !== 'ok') {
              console.error('Unable to fully close the report-feed channel.');
            }
          })
          .catch((error: unknown) => {
            console.error('Unable to close the report-feed channel.', error);
          });
      };
    },

    async publishReport(report) {
      const { error } = await client.from('reports').insert({
        id: report.id,
        title: report.title,
        description: report.description,
        category: report.category,
        severity: report.severity,
        status: report.status,
        latitude: report.coordinate.latitude,
        longitude: report.coordinate.longitude,
        reported_at: report.reportedAt,
      });
      if (error && error.code !== '23505') {
        throw error;
      }
    },
  };
}

export function createConfiguredReportFeed(): ReportFeedService | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url && !publishableKey) {
    return null;
  }
  if (!url || !publishableKey) {
    console.error(
      'Community report feed requires both Supabase environment variables.'
    );
    return null;
  }

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:') {
      throw new Error('The Supabase URL must use HTTPS.');
    }
    const client = createClient(url, publishableKey, {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    });
    return createReportFeedService(client);
  } catch (error) {
    console.error('Unable to configure the community report feed.', error);
    return null;
  }
}
