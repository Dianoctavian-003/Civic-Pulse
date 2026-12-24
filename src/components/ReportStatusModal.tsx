import { Ionicons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ThemeColors } from '../theme/colors';
import { ReportStatus, UserReportStatus } from '../types/civic';

interface ReportStatusModalProps {
  report: { id: string; title: string; status: ReportStatus } | null;
  theme: ThemeColors;
  onClose: () => void;
  onSelectStatus: (reportId: string, status: UserReportStatus) => void;
}

const USER_STATUS_OPTIONS: {
  status: UserReportStatus;
  label: string;
}[] = [
  { status: 'pending', label: 'Menunggu' },
  { status: 'in_progress', label: 'Ditangani' },
  { status: 'resolved', label: 'Teratasi' },
];

const STATUS_LABELS: Record<ReportStatus, string> = {
  pending: 'Menunggu',
  verified: 'Terverifikasi',
  in_progress: 'Ditangani',
  resolved: 'Teratasi',
};

export const ReportStatusModal = React.memo(function ReportStatusModal({
  report,
  theme,
  onClose,
  onSelectStatus,
}: ReportStatusModalProps) {
  const handleSelectStatus = useCallback(
    (status: UserReportStatus) => {
      if (report) {
        onSelectStatus(report.id, status);
      }
    },
    [onSelectStatus, report]
  );

  const statusAppearance =
    report?.status === 'resolved'
      ? {
          backgroundColor: theme.safeBg,
          borderColor: theme.safeBorder,
          color: theme.safeText,
        }
      : report?.status === 'in_progress'
        ? {
            backgroundColor: theme.accentSoft,
            borderColor: theme.accent,
            color: theme.accentText,
          }
        : report?.status === 'pending'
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
    <Modal
      visible={report !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Tutup pilihan status"
        />
        {report ? (
          <View
            style={[
              styles.dialog,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            accessibilityViewIsModal
          >
            <Text style={[styles.title, { color: theme.text }]}>
              Ubah status laporan
            </Text>
            <Text style={[styles.description, { color: theme.textMuted }]}>
              {report.title} · Saat ini {STATUS_LABELS[report.status]}
            </Text>
            {USER_STATUS_OPTIONS.map(({ status, label }) => {
              const isSelected = report.status === status;
              return (
                <Pressable
                  key={status}
                  testID={`report-status-option-${report.id}-${status}`}
                  onPress={() => handleSelectStatus(status)}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor: isSelected
                        ? statusAppearance.backgroundColor
                        : theme.surfaceMuted,
                      borderColor: isSelected
                        ? statusAppearance.borderColor
                        : theme.border,
                    },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${label}, laporan ${report.title}`}
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text
                    style={[
                      styles.optionText,
                      {
                        color: isSelected
                          ? statusAppearance.color
                          : theme.text,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                  {isSelected ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color={statusAppearance.color}
                    />
                  ) : null}
                </Pressable>
              );
            })}
            <Pressable
              testID={`cancel-report-status-${report.id}`}
              onPress={onClose}
              style={({ pressed }) => [
                styles.cancelButton,
                { borderColor: theme.border },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Batal mengubah status"
            >
              <Text style={[styles.cancelText, { color: theme.text }]}>
                Batal
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  dialog: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  description: {
    marginBottom: 4,
    fontSize: 13,
  },
  option: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  cancelButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
});
