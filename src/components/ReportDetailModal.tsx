import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ThemeColors } from '../theme/colors';
import type {
  ReportCategory,
  ReportStatus,
  ReportWithDistance,
  UserReportStatus,
} from '../types/civic';
import { formatDistance } from '../utils/spatial';
import type { UserReportUpdate } from '../store/useCivicStore';
import { REPORT_CATEGORY_OPTIONS } from '../data/reportCategories';

interface ReportDetailModalProps {
  report: ReportWithDistance | null;
  isUserReport: boolean;
  theme: ThemeColors;
  onClose: () => void;
  onSave: (reportId: string, updates: UserReportUpdate) => boolean;
  onRequestDelete: (reportId: string) => void;
}

const STATUS_OPTIONS: { value: UserReportStatus; label: string }[] = [
  { value: 'pending', label: 'Menunggu' },
  { value: 'in_progress', label: 'Ditangani' },
  { value: 'resolved', label: 'Teratasi' },
];

const STATUS_LABELS: Record<ReportStatus, string> = {
  pending: 'Menunggu',
  verified: 'Terverifikasi',
  in_progress: 'Ditangani',
  resolved: 'Teratasi',
};

const SEVERITY_LABELS = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
  critical: 'Kritis',
} as const;

function formatReportTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) {
    return 'Waktu tidak tersedia';
  }
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ReportDetailModal = React.memo(function ReportDetailModal({
  report,
  isUserReport,
  theme,
  onClose,
  onSave,
  onRequestDelete,
}: ReportDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [category, setCategory] = useState<ReportCategory>('road_damage');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<UserReportStatus>('pending');
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const reportId = report?.id;
  const reportCategory = report?.category;
  const reportDescription = report?.description;
  const reportStatus = report?.status;

  useEffect(() => {
    if (
      reportId === undefined ||
      reportCategory === undefined ||
      reportDescription === undefined ||
      reportStatus === undefined
    ) {
      return;
    }
    setCategory(reportCategory);
    setDescription(reportDescription);
    setStatus(reportStatus === 'verified' ? 'pending' : reportStatus);
    setIsEditing(false);
    setFormError(null);
    setPhotoError(false);
  }, [reportCategory, reportDescription, reportId, reportStatus]);

  const handleStartEditing = useCallback(() => {
    if (!isUserReport) {
      return;
    }
    setFormError(null);
    setIsEditing(true);
  }, [isUserReport]);

  const handleCancelEditing = useCallback(() => {
    if (!report) {
      return;
    }
    setCategory(report.category);
    setDescription(report.description);
    setStatus(report.status === 'verified' ? 'pending' : report.status);
    setFormError(null);
    setIsEditing(false);
  }, [report]);

  const handleSave = useCallback(() => {
    if (!report || !isUserReport) {
      return;
    }
    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setFormError('Deskripsi wajib diisi.');
      return;
    }
    if (trimmedDescription.length > 500) {
      setFormError('Deskripsi maksimal 500 karakter.');
      return;
    }

    const saved = onSave(report.id, {
      category,
      description: trimmedDescription,
      status,
    });
    if (saved) {
      setIsEditing(false);
      setFormError(null);
    } else {
      setFormError('Perubahan tidak dapat disimpan. Periksa kembali laporan.');
    }
  }, [category, description, isUserReport, onSave, report, status]);

  const handleRequestDelete = useCallback(() => {
    if (report && isUserReport) {
      onRequestDelete(report.id);
    }
  }, [isUserReport, onRequestDelete, report]);

  return (
    <Modal
      visible={report !== null}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      testID="report-detail-modal"
    >
      {report ? (
        <SafeAreaView
          testID="report-detail-safe-area"
          edges={['top', 'bottom']}
          style={[styles.container, { backgroundColor: theme.background }]}
        >
          <View
            style={[
              styles.header,
              { backgroundColor: theme.surface, borderBottomColor: theme.border },
            ]}
          >
            <Pressable
              testID="close-report-detail-button"
              onPress={onClose}
              style={({ pressed }) => [
                styles.iconButton,
                { backgroundColor: theme.surfaceMuted },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Tutup detail laporan"
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </Pressable>
            <Text
              style={[styles.headerTitle, { color: theme.text }]}
              numberOfLines={1}
            >
              Detail Laporan
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          {isEditing && isUserReport ? (
            <KeyboardAvoidingView
              style={styles.flex}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
              <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.formTitle, { color: theme.text }]}>
                  Edit Laporan
                </Text>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Kategori
                </Text>
                <View style={styles.optionGrid}>
                  {REPORT_CATEGORY_OPTIONS.map((option) => {
                    const selected = category === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        testID={`edit-category-${option.value}`}
                        onPress={() => setCategory(option.value)}
                        style={({ pressed }) => [
                          styles.choice,
                          {
                            backgroundColor: selected
                              ? theme.accent
                              : theme.surface,
                            borderColor: selected ? theme.accent : theme.border,
                          },
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Kategori ${option.label}`}
                        accessibilityState={{ selected }}
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            {
                              color: selected
                                ? theme.accentSolidText
                                : theme.text,
                            },
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Deskripsi
                </Text>
                <TextInput
                  testID="edit-report-description"
                  value={description}
                  onChangeText={setDescription}
                  maxLength={500}
                  multiline
                  textAlignVertical="top"
                  placeholder="Jelaskan kondisi laporan"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.descriptionInput,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  accessibilityLabel="Deskripsi laporan"
                />
                <Text
                  style={[styles.characterCount, { color: theme.textMuted }]}
                >
                  {description.length}/500
                </Text>

                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Status
                </Text>
                <View style={styles.optionGrid}>
                  {STATUS_OPTIONS.map((option) => {
                    const selected = status === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        testID={`edit-status-${option.value}`}
                        onPress={() => setStatus(option.value)}
                        style={({ pressed }) => [
                          styles.choice,
                          {
                            backgroundColor: selected
                              ? theme.accent
                              : theme.surface,
                            borderColor: selected ? theme.accent : theme.border,
                          },
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Status ${option.label}`}
                        accessibilityState={{ selected }}
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            {
                              color: selected
                                ? theme.accentSolidText
                                : theme.text,
                            },
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {formError ? (
                  <Text
                    testID="edit-report-error"
                    style={[styles.formError, { color: theme.dangerText }]}
                    accessibilityRole="alert"
                  >
                    {formError}
                  </Text>
                ) : null}
                <View style={styles.formActions}>
                  <Pressable
                    testID="cancel-edit-report-button"
                    onPress={handleCancelEditing}
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      { borderColor: theme.border },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Batalkan edit laporan"
                  >
                    <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
                      Batal
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="save-edit-report-button"
                    onPress={handleSave}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      { backgroundColor: theme.accent },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Simpan perubahan laporan"
                  >
                    <Text
                      style={[
                        styles.primaryButtonText,
                        { color: theme.accentSolidText },
                      ]}
                    >
                      Simpan
                    </Text>
                  </Pressable>
                </View>
              </ScrollView>
            </KeyboardAvoidingView>
          ) : (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {report.photoUri && !photoError ? (
                <Image
                  testID="report-detail-photo"
                  source={{ uri: report.photoUri }}
                  onError={() => setPhotoError(true)}
                  resizeMode="cover"
                  style={styles.photo}
                  accessibilityLabel={`Foto laporan ${report.title}`}
                />
              ) : (
                <View
                  testID="report-detail-photo-placeholder"
                  style={[
                    styles.photo,
                    styles.photoPlaceholder,
                    { backgroundColor: theme.surfaceMuted },
                  ]}
                  accessibilityLabel="Foto laporan tidak tersedia"
                >
                  <Ionicons name="image-outline" size={42} color={theme.textMuted} />
                </View>
              )}
              <View style={styles.badges}>
                <InfoChip
                  label={REPORT_CATEGORY_OPTIONS.find(
                    (option) => option.value === report.category
                  )?.label ?? report.category}
                  color={theme.categoryColors[report.category]}
                  theme={theme}
                />
                <InfoChip
                  label={SEVERITY_LABELS[report.severity]}
                  color={theme.severityBadges[report.severity].text}
                  theme={theme}
                  backgroundColor={theme.severityBadges[report.severity].bg}
                />
                <InfoChip
                  label={STATUS_LABELS[report.status]}
                  color={theme.accentText}
                  theme={theme}
                  backgroundColor={theme.accentSoft}
                />
              </View>
              <Text
                testID="report-detail-title"
                style={[styles.title, { color: theme.text }]}
              >
                {report.title}
              </Text>
              <Text style={[styles.description, { color: theme.textSecondary }]}>
                {report.description}
              </Text>
              <View
                style={[
                  styles.infoCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <DetailRow label="Lokasi" value={report.address} theme={theme} />
                {report.locationName ? (
                  <>
                    <View testID="report-detail-location-name">
                      <DetailRow
                        label="Nama lokasi"
                        value={report.locationName.replace(/\n/g, ' · ')}
                        theme={theme}
                      />
                    </View>
                    <DetailRow
                      label="Sumber lokasi"
                      value="© OpenStreetMap contributors"
                      theme={theme}
                    />
                  </>
                ) : null}
                <DetailRow
                  label="Koordinat"
                  value={`${report.coordinate.latitude.toFixed(5)}, ${report.coordinate.longitude.toFixed(5)}`}
                  theme={theme}
                />
                <DetailRow
                  label="Jarak"
                  value={formatDistance(report.distanceMeters)}
                  theme={theme}
                />
                <DetailRow
                  label="Dilaporkan"
                  value={formatReportTime(report.reportedAt)}
                  theme={theme}
                />
                <DetailRow label="Pelapor" value={report.reporterName} theme={theme} />
                <DetailRow label="Dukungan" value={`${report.upvotes}`} theme={theme} />
              </View>

              {isUserReport ? (
                <View style={styles.detailActions}>
                  <Pressable
                    testID="edit-user-report-button"
                    onPress={handleStartEditing}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      { backgroundColor: theme.accent },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Edit laporan"
                  >
                    <Ionicons
                      name="create-outline"
                      size={18}
                      color={theme.accentSolidText}
                    />
                    <Text
                      style={[
                        styles.primaryButtonText,
                        { color: theme.accentSolidText },
                      ]}
                    >
                      Edit Laporan
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="delete-user-report-button"
                    onPress={handleRequestDelete}
                    style={({ pressed }) => [
                      styles.deleteButton,
                      {
                        backgroundColor: theme.dangerBg,
                        borderColor: theme.dangerBorder,
                      },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Hapus laporan"
                  >
                    <Ionicons name="trash-outline" size={18} color={theme.dangerText} />
                    <Text style={[styles.deleteButtonText, { color: theme.dangerText }]}>
                      Hapus Laporan
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View
                  testID="read-only-report-notice"
                  style={[
                    styles.readOnlyNotice,
                    { backgroundColor: theme.surfaceMuted, borderColor: theme.border },
                  ]}
                >
                  <Ionicons name="information-circle-outline" size={18} color={theme.textMuted} />
                  <Text style={[styles.readOnlyText, { color: theme.textSecondary }]}>
                    Laporan contoh atau komunitas hanya dapat dilihat dan tidak bisa diedit atau dihapus.
                  </Text>
                </View>
              )}
            </ScrollView>
          )}
        </SafeAreaView>
      ) : null}
    </Modal>
  );
});

interface InfoChipProps {
  label: string;
  color: string;
  theme: ThemeColors;
  backgroundColor?: string;
}

const InfoChip = React.memo(function InfoChip({
  label,
  color,
  theme,
  backgroundColor,
}: InfoChipProps) {
  return (
    <View
      style={[
        styles.infoChip,
        {
          backgroundColor: backgroundColor ?? theme.surfaceMuted,
          borderColor: backgroundColor ? backgroundColor : theme.border,
        },
      ]}
    >
      <Text style={[styles.infoChipText, { color }]}>{label}</Text>
    </View>
  );
});

interface DetailRowProps {
  label: string;
  value: string;
  theme: ThemeColors;
}

const DetailRow = React.memo(function DetailRow({
  label,
  value,
  theme,
}: DetailRowProps) {
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.detailLabel, { color: theme.textMuted }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: theme.text }]}>{value}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  headerTitle: {
    flex: 1,
    marginLeft: 12,
    fontSize: 17,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 48,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 36,
    gap: 12,
  },
  photo: {
    width: '100%',
    height: 220,
    borderRadius: 16,
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  infoChip: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  infoChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  detailRow: {
    gap: 3,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  detailValue: {
    fontSize: 14,
    lineHeight: 20,
  },
  detailActions: {
    gap: 8,
    marginTop: 4,
  },
  primaryButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },
  deleteButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 8,
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },
  readOnlyNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  readOnlyText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  formTitle: {
    fontSize: 21,
    fontWeight: '800',
  },
  fieldLabel: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '800',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choice: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  choiceText: {
    fontSize: 12,
    fontWeight: '700',
  },
  descriptionInput: {
    minHeight: 120,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    lineHeight: 20,
  },
  characterCount: {
    alignSelf: 'flex-end',
    fontSize: 11,
  },
  formError: {
    fontSize: 13,
    fontWeight: '700',
  },
  formActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
});
