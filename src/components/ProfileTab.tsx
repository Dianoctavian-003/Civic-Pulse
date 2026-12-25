import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ReporterIdentity } from '../services/reporterIdentity';
import {
  deleteReporterIdentity,
  loadReporterIdentity,
  saveReporterIdentity,
} from '../services/reporterIdentity';
import type { ThemeColors, ThemePreference } from '../theme/colors';
import type {
  CivicReport,
  LocalNotificationKind,
  LocalNotificationPreferences,
  ReportStatus,
} from '../types/civic';

interface ProfileTabProps {
  theme: ThemeColors;
  themePreference: ThemePreference;
  version: string;
  reports: CivicReport[];
  notificationPreferences: LocalNotificationPreferences;
  onThemePreferenceChange: (preference: ThemePreference) => void;
  onNotificationPreferenceChange: (
    kind: LocalNotificationKind,
    enabled: boolean
  ) => void;
}

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  description: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}[] = [
  {
    value: 'light',
    label: 'Terang',
    description: 'Tampilan terang',
    icon: 'sunny-outline',
  },
  {
    value: 'dark',
    label: 'Gelap',
    description: 'Tampilan gelap',
    icon: 'moon-outline',
  },
  {
    value: 'system',
    label: 'Otomatis',
    description: 'Ikuti pengaturan perangkat',
    icon: 'phone-portrait-outline',
  },
];

const REPORT_STATUS_OPTIONS: {
  value: ReportStatus;
  label: string;
  color: keyof Pick<
    ThemeColors,
    'accent' | 'warningText' | 'activeGreen' | 'dangerText'
  >;
}[] = [
  { value: 'pending', label: 'Menunggu', color: 'warningText' },
  { value: 'verified', label: 'Terverifikasi', color: 'accent' },
  { value: 'in_progress', label: 'Ditangani', color: 'accent' },
  { value: 'resolved', label: 'Teratasi', color: 'activeGreen' },
];

const NOTIFICATION_OPTIONS: {
  kind: LocalNotificationKind;
  label: string;
  description: string;
}[] = [
  {
    kind: 'report_saved',
    label: 'Laporan tersimpan',
    description: 'Saat laporan baru disimpan di perangkat.',
  },
  {
    kind: 'report_status_changed',
    label: 'Status laporan berubah',
    description: 'Saat status laporan buatan Anda diperbarui.',
  },
  {
    kind: 'geofence_entered',
    label: 'Masuk zona',
    description: 'Saat GPS aktif dan memasuki zona geofence.',
  },
  {
    kind: 'geofence_exited',
    label: 'Keluar zona',
    description: 'Saat GPS aktif dan meninggalkan zona geofence.',
  },
  {
    kind: 'connection_offline',
    label: 'Koneksi offline',
    description: 'Saat perangkat kehilangan koneksi internet.',
  },
  {
    kind: 'connection_online',
    label: 'Koneksi online',
    description: 'Saat koneksi internet tersedia kembali.',
  },
];

export const ProfileTab = React.memo(function ProfileTab({
  theme,
  themePreference,
  version,
  reports,
  notificationPreferences,
  onThemePreferenceChange,
  onNotificationPreferenceChange,
}: ProfileTabProps) {
  const [identity, setIdentity] = useState<ReporterIdentity | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoadingIdentity, setIsLoadingIdentity] = useState(true);
  const [isEditingIdentity, setIsEditingIdentity] = useState(false);
  const [isSavingIdentity, setIsSavingIdentity] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [identityMessage, setIdentityMessage] = useState<string | null>(null);
  const reportCounts = React.useMemo(
    () =>
      reports.reduce<Record<ReportStatus, number>>(
        (counts, report) => ({
          ...counts,
          [report.status]: counts[report.status] + 1,
        }),
        { pending: 0, verified: 0, in_progress: 0, resolved: 0 }
      ),
    [reports]
  );

  useEffect(() => {
    let active = true;
    loadReporterIdentity()
      .then((storedIdentity) => {
        if (!active) {
          return;
        }
        setIdentity(storedIdentity);
        setName(storedIdentity?.name ?? '');
        setPhone(storedIdentity?.phone ?? '');
      })
      .catch((error: unknown) => {
        console.error('Unable to load reporter identity in the profile.', error);
        if (active) {
          setIdentityError('Identitas tidak dapat dimuat. Coba buka kembali Profil.');
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingIdentity(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleStartEditing = useCallback(() => {
    setName(identity?.name ?? '');
    setPhone(identity?.phone ?? '');
    setIdentityError(null);
    setIdentityMessage(null);
    setIsEditingIdentity(true);
  }, [identity]);

  const handleCancelEditing = useCallback(() => {
    setName(identity?.name ?? '');
    setPhone(identity?.phone ?? '');
    setIdentityError(null);
    setIsEditingIdentity(false);
  }, [identity]);

  const handleSaveIdentity = useCallback(async () => {
    const nextIdentity = { name: name.trim(), phone: phone.trim() };
    if (!nextIdentity.name || nextIdentity.name.length > 80) {
      setIdentityError('Nama wajib diisi dan maksimal 80 karakter.');
      return;
    }
    if (!/^[+0-9()\s-]{8,24}$/.test(nextIdentity.phone)) {
      setIdentityError('Masukkan nomor HP yang valid (8–24 karakter angka).');
      return;
    }

    setIsSavingIdentity(true);
    setIdentityError(null);
    setIdentityMessage(null);
    try {
      await saveReporterIdentity(nextIdentity);
      setIdentity(nextIdentity);
      setName(nextIdentity.name);
      setPhone(nextIdentity.phone);
      setIsEditingIdentity(false);
      setIdentityMessage('Identitas tersimpan dengan aman di perangkat ini.');
    } catch (error) {
      console.error('Unable to save reporter identity from the profile.', error);
      setIdentityError('Identitas gagal disimpan. Periksa input dan coba lagi.');
    } finally {
      setIsSavingIdentity(false);
    }
  }, [name, phone]);

  const handleDeleteIdentity = useCallback(() => {
    if (!identity) {
      return;
    }
    Alert.alert(
      'Hapus identitas?',
      'Nama dan nomor HP akan dihapus dari SecureStore di perangkat ini.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void deleteReporterIdentity()
              .then(() => {
                setIdentity(null);
                setName('');
                setPhone('');
                setIdentityError(null);
                setIdentityMessage('Identitas telah dihapus dari perangkat ini.');
                setIsEditingIdentity(false);
              })
              .catch((error: unknown) => {
                console.error('Unable to delete reporter identity.', error);
                setIdentityError('Identitas gagal dihapus. Coba lagi.');
              });
          },
        },
      ]
    );
  }, [identity]);

  return (
    <ScrollView
      testID="profile-screen"
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heading}>
        <Text style={[styles.title, { color: theme.text }]}>Profil</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Identitas dan preferensi aplikasi di perangkat ini.
        </Text>
      </View>

      <View
        testID="profile-activity-card"
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.cardHeading}>
          <View
            style={[
              styles.headingIcon,
              { backgroundColor: theme.accentSoft },
            ]}
          >
            <Ionicons
              name="stats-chart-outline"
              size={20}
              color={theme.accentText}
            />
          </View>
          <View style={styles.cardHeadingText}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Ringkasan Aktivitas
            </Text>
            <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>
              Jumlah laporan pada aplikasi menurut status.
            </Text>
          </View>
        </View>
        <View style={styles.activityGrid}>
          {REPORT_STATUS_OPTIONS.map((status) => (
            <View
              key={status.value}
              testID={`profile-report-count-${status.value}`}
              style={[
                styles.activityItem,
                {
                  backgroundColor: theme.surfaceMuted,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.activityCount,
                  { color: theme[status.color] },
                ]}
              >
                {reportCounts[status.value]}
              </Text>
              <Text style={[styles.activityLabel, { color: theme.textMuted }]}>
                {status.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.cardHeading}>
          <View
            style={[
              styles.headingIcon,
              { backgroundColor: theme.accentSoft },
            ]}
          >
            <Ionicons name="person-outline" size={20} color={theme.accentText} />
          </View>
          <View style={styles.cardHeadingText}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Identitas Pelapor
            </Text>
            <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>
              Hanya disimpan di perangkat, bukan dikirim ke feed komunitas.
            </Text>
          </View>
        </View>

        {isLoadingIdentity ? (
          <Text
            testID="profile-identity-loading"
            style={[styles.bodyText, { color: theme.textMuted }]}
          >
            Memuat identitas…
          </Text>
        ) : isEditingIdentity ? (
          <View style={styles.form}>
            <Text style={[styles.fieldLabel, { color: theme.text }]}>Nama</Text>
            <TextInput
              testID="profile-name-input"
              value={name}
              onChangeText={setName}
              maxLength={80}
              placeholder="Nama pelapor"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              accessibilityLabel="Nama pelapor"
              autoCapitalize="words"
            />
            <Text style={[styles.fieldLabel, { color: theme.text }]}>Nomor HP</Text>
            <TextInput
              testID="profile-phone-input"
              value={phone}
              onChangeText={setPhone}
              maxLength={24}
              placeholder="Contoh: +62 812 3456 7890"
              placeholderTextColor={theme.textMuted}
              keyboardType="phone-pad"
              style={[
                styles.input,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              accessibilityLabel="Nomor HP pelapor"
            />
            <View style={styles.actions}>
              <ProfileButton
                testID="cancel-profile-identity-button"
                label="Batal"
                onPress={handleCancelEditing}
                theme={theme}
                secondary
              />
              <ProfileButton
                testID="save-profile-identity-button"
                label={isSavingIdentity ? 'Menyimpan…' : 'Simpan'}
                onPress={() => void handleSaveIdentity()}
                theme={theme}
                disabled={isSavingIdentity}
              />
            </View>
          </View>
        ) : (
          <View style={styles.identityContent}>
            <Text
              testID="profile-identity-name"
              style={[styles.identityName, { color: theme.text }]}
            >
              {identity?.name ?? 'Identitas belum ditambahkan'}
            </Text>
            {identity ? (
              <Text
                testID="profile-identity-phone"
                style={[styles.bodyText, { color: theme.textSecondary }]}
              >
                {identity.phone}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <ProfileButton
                testID="edit-profile-identity-button"
                label={identity ? 'Ubah Identitas' : 'Tambah Identitas'}
                onPress={handleStartEditing}
                theme={theme}
              />
              {identity ? (
                <Pressable
                  testID="delete-profile-identity-button"
                  onPress={handleDeleteIdentity}
                  style={({ pressed }) => [
                    styles.deleteIdentityButton,
                    { borderColor: theme.dangerBorder },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus identitas pelapor"
                >
                  <Text style={[styles.deleteIdentityText, { color: theme.dangerText }]}>
                    Hapus
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        )}

        {identityError ? (
          <Text
            testID="profile-identity-error"
            style={[styles.errorText, { color: theme.dangerText }]}
            accessibilityRole="alert"
          >
            {identityError}
          </Text>
        ) : null}
        {identityMessage ? (
          <Text
            testID="profile-identity-message"
            style={[styles.successText, { color: theme.safeText }]}
          >
            {identityMessage}
          </Text>
        ) : null}
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.cardHeading}>
          <View
            style={[
              styles.headingIcon,
              { backgroundColor: theme.accentSoft },
            ]}
          >
            <Ionicons name="contrast-outline" size={20} color={theme.accentText} />
          </View>
          <View style={styles.cardHeadingText}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Tema</Text>
            <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>
              Preferensi ini tersimpan di perangkat.
            </Text>
          </View>
        </View>
        <View style={styles.themeOptions}>
          {THEME_OPTIONS.map((option) => {
            const selected = themePreference === option.value;
            return (
              <Pressable
                key={option.value}
                testID={`profile-theme-${option.value}`}
                onPress={() => onThemePreferenceChange(option.value)}
                style={({ pressed }) => [
                  styles.themeOption,
                  {
                    backgroundColor: selected
                      ? theme.accentSoft
                      : theme.surfaceMuted,
                    borderColor: selected ? theme.accent : theme.border,
                  },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Gunakan tema ${option.label}`}
                accessibilityState={{ selected }}
              >
                <Ionicons
                  name={option.icon}
                  size={18}
                  color={selected ? theme.accentText : theme.textMuted}
                />
                <View style={styles.themeOptionText}>
                  <Text
                    style={[
                      styles.themeOptionTitle,
                      { color: selected ? theme.accentText : theme.text },
                    ]}
                  >
                    {option.label}
                  </Text>
                  <Text
                    style={[
                      styles.themeOptionDescription,
                      { color: theme.textMuted },
                    ]}
                  >
                    {option.description}
                  </Text>
                </View>
                {selected ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={theme.accent}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View
        testID="profile-notification-settings"
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.cardHeading}>
          <View
            style={[
              styles.headingIcon,
              { backgroundColor: theme.accentSoft },
            ]}
          >
            <Ionicons
              name="notifications-outline"
              size={20}
              color={theme.accentText}
            />
          </View>
          <View style={styles.cardHeadingText}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Pengaturan Peringatan
            </Text>
            <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>
              Peringatan lokal tersimpan di perangkat, tanpa push notification.
            </Text>
          </View>
        </View>
        {NOTIFICATION_OPTIONS.map((option) => (
          <View
            key={option.kind}
            style={[
              styles.notificationPreferenceRow,
              { borderBottomColor: theme.border },
            ]}
          >
            <View style={styles.notificationPreferenceText}>
              <Text
                style={[
                  styles.notificationPreferenceTitle,
                  { color: theme.text },
                ]}
              >
                {option.label}
              </Text>
              <Text
                style={[
                  styles.notificationPreferenceDescription,
                  { color: theme.textMuted },
                ]}
              >
                {option.description}
              </Text>
            </View>
            <Switch
              testID={`profile-notification-${option.kind}`}
              value={notificationPreferences[option.kind]}
              onValueChange={(enabled) =>
                onNotificationPreferenceChange(option.kind, enabled)
              }
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor={theme.surface}
              accessibilityRole="switch"
              accessibilityLabel={option.label}
              accessibilityState={{
                checked: notificationPreferences[option.kind],
              }}
            />
          </View>
        ))}
      </View>

      <View
        testID="profile-report-help"
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.cardHeading}>
          <View
            style={[
              styles.headingIcon,
              { backgroundColor: theme.accentSoft },
            ]}
          >
            <Ionicons
              name="help-circle-outline"
              size={20}
              color={theme.accentText}
            />
          </View>
          <View style={styles.cardHeadingText}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Bantuan Singkat
            </Text>
            <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>
              Cara membuat laporan
            </Text>
          </View>
        </View>
        <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
          1. Pilih banner laporan atau kategori di Beranda.{'\n'}
          2. Ambil foto kejadian dan isi deskripsinya.{'\n'}
          3. Simpan; laporan tersedia di perangkat ini.
        </Text>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.cardHeading}>
          <View
            style={[
              styles.headingIcon,
              { backgroundColor: theme.accentSoft },
            ]}
          >
            <Ionicons name="information-circle-outline" size={20} color={theme.accentText} />
          </View>
          <View style={styles.cardHeadingText}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Tentang Civic Pulse
            </Text>
            <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>
              Pelaporan infrastruktur warga dan mitigasi bencana · SDG 11
            </Text>
          </View>
        </View>
        <Text
          testID="profile-app-version"
          style={[styles.bodyText, { color: theme.textSecondary }]}
        >
          Versi aplikasi {version}
        </Text>
        <View style={styles.privacyRow}>
          <Ionicons name="shield-outline" size={17} color={theme.accent} />
          <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
            Nama dan nomor HP disimpan di SecureStore. Foto di Document Vault
            disimpan lokal dan tidak dienkripsi.
          </Text>
        </View>
        <View style={styles.privacyRow}>
          <Ionicons name="cloud-outline" size={17} color={theme.accent} />
          <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
            Data laporan contoh bersifat lokal. Feed komunitas opsional hanya
            menerima metadata laporan, bukan identitas atau foto.
          </Text>
        </View>
        <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
          Peringatan disimpan lokal di perangkat. Aplikasi tidak memakai login
          atau push notification.
        </Text>
      </View>
    </ScrollView>
  );
});

interface ProfileButtonProps {
  testID: string;
  label: string;
  onPress: () => void;
  theme: ThemeColors;
  secondary?: boolean;
  disabled?: boolean;
}

const ProfileButton = React.memo(function ProfileButton({
  testID,
  label,
  onPress,
  theme,
  secondary = false,
  disabled = false,
}: ProfileButtonProps) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.profileButton,
        secondary
          ? {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            }
          : {
              backgroundColor: theme.accent,
              borderColor: theme.accent,
            },
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Text
        style={[
          styles.profileButtonText,
          {
            color: secondary ? theme.text : theme.accentSolidText,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
    padding: 16,
    paddingBottom: 100,
    gap: 14,
  },
  heading: {
    gap: 4,
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  headingIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  cardHeadingText: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  cardSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  activityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  activityItem: {
    flexBasis: '48%',
    minHeight: 64,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
    gap: 2,
  },
  activityCount: {
    fontSize: 20,
    fontWeight: '800',
  },
  activityLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  notificationPreferenceRow: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 6,
    gap: 8,
  },
  notificationPreferenceText: {
    flex: 1,
    gap: 2,
  },
  notificationPreferenceTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  notificationPreferenceDescription: {
    fontSize: 11,
    lineHeight: 16,
  },
  identityContent: {
    gap: 5,
  },
  identityName: {
    fontSize: 16,
    fontWeight: '800',
  },
  bodyText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  form: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  profileButton: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  profileButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
  deleteIdentityButton: {
    minHeight: 44,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  deleteIdentityText: {
    fontSize: 13,
    fontWeight: '800',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
  },
  successText: {
    fontSize: 12,
    fontWeight: '700',
  },
  themeOptions: {
    gap: 8,
  },
  themeOption: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 10,
  },
  themeOptionText: {
    flex: 1,
    gap: 2,
  },
  themeOptionTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  themeOptionDescription: {
    fontSize: 11,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
});
