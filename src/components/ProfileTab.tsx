import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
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

interface ProfileTabProps {
  theme: ThemeColors;
  themePreference: ThemePreference;
  version: string;
  onThemePreferenceChange: (preference: ThemePreference) => void;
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

export const ProfileTab = React.memo(function ProfileTab({
  theme,
  themePreference,
  version,
  onThemePreferenceChange,
}: ProfileTabProps) {
  const [identity, setIdentity] = useState<ReporterIdentity | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoadingIdentity, setIsLoadingIdentity] = useState(true);
  const [isEditingIdentity, setIsEditingIdentity] = useState(false);
  const [isSavingIdentity, setIsSavingIdentity] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [identityMessage, setIdentityMessage] = useState<string | null>(null);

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
