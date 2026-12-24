import { Ionicons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { ThemeColors } from '../theme/colors';
import {
  ReportCategory,
  ReportSeverity,
  ReportStatus,
  ReportWithDistance,
} from '../types/civic';
import { formatDistance } from '../utils/spatial';

interface ReportCardProps {
  report: ReportWithDistance;
  isSelected: boolean;
  isUserReport: boolean;
  onSelect: (reportId: string) => void;
  onUpvote: (reportId: string) => void;
  onRequestStatusChange: (reportId: string) => void;
  onDelete: (reportId: string) => void;
  theme: ThemeColors;
}

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  road_damage: 'Jalan Rusak',
  flooding: 'Banjir',
  broken_bridge: 'Jembatan',
  fallen_tree: 'Pohon Tumbang',
  streetlight_out: 'Lampu PJU',
  drainage_clog: 'Drainase',
};

const SEVERITY_LABELS: Record<ReportSeverity, string> = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
  critical: 'Kritis',
};

const STATUS_LABELS: Record<ReportStatus, string> = {
  pending: 'Menunggu',
  verified: 'Terverifikasi',
  in_progress: 'Ditangani',
  resolved: 'Teratasi',
};

export const ReportCard = React.memo(function ReportCard({
  report,
  isSelected,
  isUserReport,
  onSelect,
  onUpvote,
  onRequestStatusChange,
  onDelete,
  theme,
}: ReportCardProps) {
  const pressScale = useSharedValue(1);
  const pressAnimationStyle = useAnimatedStyle(
    () => ({ transform: [{ scale: pressScale.value }] }),
    []
  );
  const severityStyle = theme.severityBadges[report.severity];
  const categoryColor = theme.categoryColors[report.category];

  const handleSelect = useCallback(() => {
    onSelect(report.id);
  }, [onSelect, report.id]);

  const handleUpvote = useCallback(() => {
    onUpvote(report.id);
  }, [onUpvote, report.id]);

  const handleChangeStatus = useCallback(() => {
    if (!isUserReport) {
      return;
    }
    onRequestStatusChange(report.id);
  }, [isUserReport, onRequestStatusChange, report.id]);

  const handleDelete = useCallback(() => {
    onDelete(report.id);
  }, [onDelete, report.id]);
  const handlePressIn = useCallback(() => {
    pressScale.value = withTiming(0.985, { duration: 90 });
  }, [pressScale]);
  const handlePressOut = useCallback(() => {
    pressScale.value = withTiming(1, { duration: 120 });
  }, [pressScale]);

  const statusAppearance =
    report.status === 'resolved'
      ? {
          backgroundColor: theme.safeBg,
          borderColor: theme.safeBorder,
          color: theme.safeText,
        }
      : report.status === 'in_progress'
        ? {
            backgroundColor: theme.accentSoft,
            borderColor: theme.accent,
            color: theme.accentText,
          }
        : report.status === 'pending'
          ? {
              backgroundColor: theme.warningBg,
              borderColor: theme.warningBorder,
              color: theme.warningText,
            }
          : {
              backgroundColor: theme.surfaceMuted,
              borderColor: theme.border,
              color: theme.textSecondary,
            };

  return (
    <Animated.View
      entering={FadeInDown.duration(160)}
      style={pressAnimationStyle}
    >
      <Pressable
        testID={`report-card-${report.id}`}
        onPress={handleSelect}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: isSelected ? theme.surfaceSelected : theme.surface,
            borderColor: isSelected ? theme.accent : theme.border,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Pilih laporan ${report.title}`}
        accessibilityState={{ selected: isSelected }}
      >
        <View style={styles.headerRow}>
          <View style={styles.badgesRow}>
            <View
              style={[
                styles.categoryBadge,
                {
                  backgroundColor: theme.surfaceMuted,
                  borderColor: categoryColor,
                },
              ]}
            >
              <Text
                style={[styles.categoryText, { color: theme.textSecondary }]}
              >
                {CATEGORY_LABELS[report.category]}
              </Text>
            </View>
            <View
              style={[
                styles.severityBadge,
                { backgroundColor: severityStyle.bg },
              ]}
            >
              <Text
                style={[styles.severityText, { color: severityStyle.text }]}
              >
                {SEVERITY_LABELS[report.severity]}
              </Text>
            </View>
          </View>

          <Text
            testID={`report-distance-${report.id}`}
            style={[styles.distance, { color: theme.accent }]}
          >
            {formatDistance(report.distanceMeters)}
          </Text>
        </View>

        <Text style={[styles.title, { color: theme.text }]}>{report.title}</Text>
        <Text
          style={[styles.description, { color: theme.textSecondary }]}
          numberOfLines={2}
        >
          {report.description}
        </Text>

        <View style={styles.footerRow}>
          <View style={styles.metaColumn}>
            <Text
              style={[styles.address, { color: theme.textSecondary }]}
              numberOfLines={1}
            >
              {report.address}
            </Text>
            <View style={styles.reporterStatusRow}>
              <Text style={[styles.reporter, { color: theme.textMuted }]}>
                {report.reporterName}
              </Text>
              {isUserReport ? (
                <Pressable
                  testID={`report-status-action-${report.id}`}
                  onPress={handleChangeStatus}
                  style={({ pressed }) => [
                    styles.statusAction,
                    {
                      backgroundColor: statusAppearance.backgroundColor,
                      borderColor: statusAppearance.borderColor,
                    },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Ubah status laporan ${report.title}, saat ini ${STATUS_LABELS[report.status]}`}
                  accessibilityHint="Membuka pilihan status laporan."
                >
                  {report.status === 'resolved' ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={13}
                      color={statusAppearance.color}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.statusText,
                      { color: statusAppearance.color },
                    ]}
                  >
                    {STATUS_LABELS[report.status]}
                  </Text>
                </Pressable>
              ) : (
                <View
                  testID={`report-status-badge-${report.id}`}
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: statusAppearance.backgroundColor,
                      borderColor: statusAppearance.borderColor,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: statusAppearance.color },
                    ]}
                  >
                    {STATUS_LABELS[report.status]}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <Pressable
            testID={`upvote-button-${report.id}`}
            onPress={handleUpvote}
            style={({ pressed }) => [
              styles.upvoteButton,
              { backgroundColor: theme.accentSoft },
              pressed && styles.pressed,
            ]}
            accessibilityLabel={`Dukung laporan ${report.title}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: false }}
          >
            <Ionicons
              name="arrow-up-circle-outline"
              size={18}
              color={theme.accentText}
            />
            <Text
              testID={`upvote-count-${report.id}`}
              style={[styles.upvoteCount, { color: theme.accentText }]}
            >
              {report.upvotes}
            </Text>
          </Pressable>
          {isUserReport ? (
            <Pressable
              testID={`delete-user-report-${report.id}`}
              onPress={handleDelete}
              style={({ pressed }) => [
                styles.deleteButton,
                {
                  backgroundColor: theme.dangerBg,
                  borderColor: theme.dangerBorder,
                },
                pressed && styles.pressed,
              ]}
              accessibilityLabel={`Hapus laporan ${report.title}`}
              accessibilityRole="button"
            >
              <Ionicons
                name="trash-outline"
                size={18}
                color={theme.dangerText}
              />
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '600',
  },
  severityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  severityText: {
    fontSize: 11,
    fontWeight: '700',
  },
  distance: {
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  description: {
    fontSize: 12,
    lineHeight: 17,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    gap: 10,
  },
  metaColumn: {
    flex: 1,
    gap: 2,
  },
  reporterStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  address: {
    fontSize: 11,
    fontWeight: '600',
  },
  reporter: {
    fontSize: 11,
  },
  statusAction: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    gap: 4,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  upvoteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
    gap: 5,
  },
  upvoteCount: {
    fontSize: 12,
    fontWeight: '700',
  },
  deleteButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 22,
  },
  pressed: {
    opacity: 0.72,
  },
});
