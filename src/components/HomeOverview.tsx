import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HOME_CATEGORY_OPTIONS } from '../data/reportCategories';
import type { ThemeColors } from '../theme/colors';
import type {
  AdaptiveTrackingConfig,
  Coordinates,
  ReportCategory,
  ReportWithDistance,
} from '../types/civic';
import { formatDistance } from '../utils/spatial';
import { CivicMapPreview } from './CivicMapPreview';

interface HomeOverviewProps {
  theme: ThemeColors;
  reports: ReportWithDistance[];
  userCoords: Coordinates | null;
  zoneCount: number;
  trackingConfig: AdaptiveTrackingConfig;
  isTracking: boolean;
  isMapModalVisible: boolean;
  onCreateReport: (category: ReportCategory) => void;
  onViewAllReports: () => void;
  onOpenMap: () => void;
  onOpenReport: (reportId: string) => void;
}

const GRADIENT_COLORS = [
  '#1D4ED8',
  '#1E53D6',
  '#2058D4',
  '#225DD2',
  '#2462D0',
  '#2667CE',
  '#286CCC',
  '#2A71CA',
];

export const HomeOverview = React.memo(function HomeOverview({
  theme,
  reports,
  userCoords,
  zoneCount,
  trackingConfig,
  isTracking,
  isMapModalVisible,
  onCreateReport,
  onViewAllReports,
  onOpenMap,
  onOpenReport,
}: HomeOverviewProps) {
  const recentReports = useMemo(
    () =>
      [...reports]
        .sort(
          (first, second) =>
            Date.parse(second.reportedAt) - Date.parse(first.reportedAt)
        )
        .slice(0, 3),
    [reports]
  );

  return (
    <View testID="home-overview" style={styles.container}>
      <View style={styles.greeting}>
        <Text style={[styles.greetingTitle, { color: theme.text }]}>Halo!</Text>
        <Text style={[styles.greetingSubtitle, { color: theme.textSecondary }]}>
          Bersama, kita jaga lingkungan sekitar.
        </Text>
      </View>

      <Pressable
        testID="home-report-banner"
        onPress={() => onCreateReport('road_damage')}
        style={({ pressed }) => [
          styles.heroBanner,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Laporkan kejadian di jalan dengan mudah di sini"
        accessibilityHint="Membuka kamera untuk membuat laporan"
      >
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.gradientRow]}
        >
          {GRADIENT_COLORS.map((color) => (
            <View
              key={color}
              style={[styles.gradientStop, { backgroundColor: color }]}
            />
          ))}
          <View style={styles.heroCircleLarge} />
          <View style={styles.heroCircleSmall} />
        </View>
        <View style={styles.heroContent}>
          <View style={styles.heroTextBlock}>
            <Text style={styles.heroEyebrow}>CIVIC PULSE</Text>
            <Text style={styles.heroTitle}>
              Laporkan kejadian di jalan dengan mudah di sini!
            </Text>
            <View style={styles.heroAction}>
              <Text style={styles.heroActionText}>Buat laporan</Text>
              <Ionicons name="arrow-forward" size={16} color="#1D4ED8" />
            </View>
          </View>
          <View style={styles.heroIcon}>
            <Ionicons name="megaphone-outline" size={34} color="#FFFFFF" />
          </View>
        </View>
      </Pressable>

      <View style={styles.sectionHeading}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Kategori laporan
        </Text>
        <Pressable
          testID="home-view-all-categories"
          onPress={onViewAllReports}
          style={styles.viewAllButton}
          accessibilityRole="button"
          accessibilityLabel="Lihat semua laporan"
        >
          <Text style={[styles.viewAllText, { color: theme.accent }]}>
            Lihat Semua
          </Text>
          <Ionicons name="chevron-forward" size={15} color={theme.accent} />
        </Pressable>
      </View>

      <View style={styles.categoryGrid}>
        {HOME_CATEGORY_OPTIONS.map((category) => (
          <HomeCategoryCard
            key={category.value}
            label={category.label}
            category={category.value}
            icon={category.icon}
            color={theme.categoryColors[category.value]}
            theme={theme}
            onPress={onCreateReport}
          />
        ))}
      </View>

      <View
        testID="local-storage-info"
        style={[
          styles.localInfo,
          { backgroundColor: theme.safeBg, borderColor: theme.safeBorder },
        ]}
      >
        <Ionicons name="phone-portrait-outline" size={17} color={theme.safeText} />
        <Text style={[styles.localInfoText, { color: theme.safeText }]}>
          Laporan tersimpan di perangkat ini
        </Text>
      </View>

      <View style={styles.sectionHeading}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Pantau laporan terkini
        </Text>
        <Pressable
          onPress={onOpenMap}
          style={styles.mapOpenButton}
          accessibilityRole="button"
          accessibilityLabel="Buka peta laporan layar penuh"
        >
          <Ionicons name="map-outline" size={17} color={theme.accent} />
        </Pressable>
      </View>

      {!isMapModalVisible ? (
        <CivicMapPreview
          userCoords={userCoords}
          reportCount={reports.length}
          zoneCount={zoneCount}
          trackingConfig={trackingConfig}
          isTracking={isTracking}
          theme={theme}
          onPress={onOpenMap}
        />
      ) : null}

      <View style={styles.recentList}>
        {recentReports.length > 0 ? (
          recentReports.map((report) => (
            <RecentReportRow
              key={report.id}
              report={report}
              theme={theme}
              onPress={onOpenReport}
            />
          ))
        ) : (
          <View
            style={[
              styles.noReports,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.noReportsText, { color: theme.textMuted }]}>
              Belum ada laporan untuk ditampilkan.
            </Text>
          </View>
        )}
      </View>
    </View>
  );
});

interface HomeCategoryCardProps {
  category: ReportCategory;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  theme: ThemeColors;
  onPress: (category: ReportCategory) => void;
}

const HomeCategoryCard = React.memo(function HomeCategoryCard({
  category,
  label,
  icon,
  color,
  theme,
  onPress,
}: HomeCategoryCardProps) {
  const handlePress = useCallback(() => {
    onPress(category);
  }, [category, onPress]);

  return (
    <Pressable
      testID={`home-category-${category}`}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.categoryCard,
        { backgroundColor: theme.surface, borderColor: theme.border },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Buat laporan: ${label}`}
    >
      <View
        style={[styles.categoryIcon, { backgroundColor: theme.surfaceMuted }]}
      >
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text
        style={[styles.categoryLabel, { color: theme.text }]}
        numberOfLines={2}
      >
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={15} color={theme.textMuted} />
    </Pressable>
  );
});

interface RecentReportRowProps {
  report: ReportWithDistance;
  theme: ThemeColors;
  onPress: (reportId: string) => void;
}

const RecentReportRow = React.memo(function RecentReportRow({
  report,
  theme,
  onPress,
}: RecentReportRowProps) {
  const handlePress = useCallback(() => {
    onPress(report.id);
  }, [onPress, report.id]);

  return (
    <Pressable
      testID={`home-recent-report-${report.id}`}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.recentRow,
        { backgroundColor: theme.surface, borderColor: theme.border },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Laporan terbaru: ${report.title}, ${formatDistance(report.distanceMeters)}`}
    >
      <View
        style={[
          styles.recentDot,
          { backgroundColor: theme.categoryColors[report.category] },
        ]}
      />
      <View style={styles.recentTextBlock}>
        <Text
          style={[styles.recentTitle, { color: theme.text }]}
          numberOfLines={1}
        >
          {report.title}
        </Text>
        <Text
          style={[styles.recentAddress, { color: theme.textMuted }]}
          numberOfLines={1}
        >
          {report.address}
        </Text>
      </View>
      <Text style={[styles.recentDistance, { color: theme.textSecondary }]}>
        {formatDistance(report.distanceMeters)}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 12,
    paddingBottom: 8,
  },
  greeting: {
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  greetingTitle: {
    fontSize: 24,
    fontWeight: '800',
  },
  greetingSubtitle: {
    marginTop: 2,
    fontSize: 13,
  },
  heroBanner: {
    minHeight: 144,
    marginHorizontal: 16,
    overflow: 'hidden',
    borderRadius: 20,
  },
  gradientRow: {
    flexDirection: 'row',
  },
  gradientStop: {
    flex: 1,
  },
  heroCircleLarge: {
    position: 'absolute',
    width: 140,
    height: 140,
    top: -56,
    right: -24,
    borderRadius: 70,
    backgroundColor: 'rgba(147, 197, 253, 0.18)',
  },
  heroCircleSmall: {
    position: 'absolute',
    width: 82,
    height: 82,
    bottom: -42,
    right: 68,
    borderRadius: 41,
    backgroundColor: 'rgba(191, 219, 254, 0.14)',
  },
  heroContent: {
    flex: 1,
    minHeight: 144,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 12,
  },
  heroTextBlock: {
    flex: 1,
    gap: 7,
  },
  heroEyebrow: {
    color: '#DBEAFE',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroTitle: {
    maxWidth: 270,
    color: '#FFFFFF',
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '800',
  },
  heroAction: {
    minHeight: 44,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  heroActionText: {
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '800',
  },
  heroIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  sectionHeading: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginTop: 4,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
  },
  viewAllButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '800',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryCard: {
    width: '48%',
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 14,
    gap: 8,
  },
  categoryIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  categoryLabel: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
  },
  localInfo: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
    gap: 8,
  },
  localInfoText: {
    fontSize: 12,
    fontWeight: '700',
  },
  mapOpenButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  recentList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  recentRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderWidth: 1,
    borderRadius: 13,
    gap: 9,
  },
  recentDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  recentTextBlock: {
    flex: 1,
    gap: 3,
  },
  recentTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  recentAddress: {
    fontSize: 10,
  },
  recentDistance: {
    fontSize: 10,
    fontWeight: '700',
  },
  noReports: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 13,
  },
  noReportsText: {
    fontSize: 12,
  },
  pressed: {
    opacity: 0.76,
  },
});
