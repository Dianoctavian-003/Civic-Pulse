import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  deleteVaultPhoto,
  listVaultPhotos,
  VaultPhoto,
} from '../services/documentVault';
import { ThemeColors } from '../theme/colors';

interface DocumentVaultModalProps {
  visible: boolean;
  theme: ThemeColors;
  onClose: () => void;
  onPhotoDeleted: (photoUri: string) => void;
}

export const DocumentVaultModal = React.memo(function DocumentVaultModal({
  visible,
  theme,
  onClose,
  onPhotoDeleted,
}: DocumentVaultModalProps) {
  const [photos, setPhotos] = useState<VaultPhoto[]>([]);
  const [selectedPhotoName, setSelectedPhotoName] = useState<string | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [deletingPhotoName, setDeletingPhotoName] = useState<string | null>(
    null
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!visible) {
      setSelectedPhotoName(null);
      return;
    }

    let isActive = true;
    setIsLoading(true);
    setLoadError(null);

    void listVaultPhotos()
      .then((items) => {
        if (isActive) {
          setPhotos(items);
        }
      })
      .catch((error) => {
        console.error('Unable to load Document Vault.', error);
        if (isActive) {
          setLoadError('Vault tidak dapat dimuat. Periksa penyimpanan lalu coba lagi.');
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [refreshKey, visible]);

  const selectedPhoto = useMemo(
    () => photos.find((photo) => photo.name === selectedPhotoName) ?? null,
    [photos, selectedPhotoName]
  );

  const handleRetry = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  const handleDeleteConfirmed = useCallback(
    async (photo: VaultPhoto) => {
      setDeletingPhotoName(photo.name);
      setLoadError(null);
      try {
        await deleteVaultPhoto(photo.name);
        onPhotoDeleted(photo.uri);
        setSelectedPhotoName(null);
        setRefreshKey((key) => key + 1);
      } catch (error) {
        console.error('Unable to delete a Document Vault photo.', error);
        setLoadError('Foto tidak dapat dihapus. Periksa penyimpanan lalu coba lagi.');
      } finally {
        setDeletingPhotoName(null);
      }
    },
    [onPhotoDeleted]
  );

  const handleRequestDelete = useCallback(
    (photo: VaultPhoto) => {
      Alert.alert(
        'Hapus foto?',
        'Foto ini akan dihapus permanen dari Document Vault.',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Hapus',
            style: 'destructive',
            onPress: () => void handleDeleteConfirmed(photo),
          },
        ]
      );
    },
    [handleDeleteConfirmed]
  );

  const keyExtractor = useCallback((item: VaultPhoto) => item.name, []);

  const renderPhoto = useCallback(
    ({ item }: { item: VaultPhoto }) => (
      <Pressable
        testID={`vault-photo-${item.name}`}
        onPress={() => setSelectedPhotoName(item.name)}
        style={[
          styles.photoRow,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Lihat foto di Document Vault"
      >
        <Image source={{ uri: item.uri }} style={styles.thumbnail} />
        <View style={styles.photoInfo}>
          <Text
            numberOfLines={1}
            style={[styles.photoName, { color: theme.text }]}
          >
            {item.name}
          </Text>
          <Text style={[styles.photoSize, { color: theme.textMuted }]}>
            {item.size === null
              ? 'Foto laporan'
              : `${Math.max(1, Math.round(item.size / 1024))} KB`}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
      </Pressable>
    ),
    [theme]
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      testID="document-vault-modal"
    >
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View
          style={[
            styles.header,
            { backgroundColor: theme.surface, borderBottomColor: theme.border },
          ]}
        >
          {selectedPhoto ? (
            <Pressable
              testID="vault-back-button"
              onPress={() => setSelectedPhotoName(null)}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel="Kembali ke daftar Vault"
            >
              <Ionicons name="arrow-back" size={20} color={theme.text} />
            </Pressable>
          ) : null}
          <Text style={[styles.title, { color: theme.text }]}>
            Document Vault
          </Text>
          <Pressable
            testID="close-vault-button"
            onPress={onClose}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel="Tutup Document Vault"
          >
            <Ionicons name="close" size={22} color={theme.text} />
          </Pressable>
        </View>

        {selectedPhoto ? (
          <View style={styles.viewer}>
            <Image
              testID="vault-photo-viewer"
              source={{ uri: selectedPhoto.uri }}
              style={styles.fullPhoto}
              resizeMode="contain"
            />
            <Text
              numberOfLines={1}
              style={[styles.photoName, { color: theme.text }]}
            >
              {selectedPhoto.name}
            </Text>
            {loadError ? (
              <Text
                testID="vault-delete-error"
                style={[styles.stateText, { color: theme.dangerText }]}
              >
                {loadError}
              </Text>
            ) : null}
            <Pressable
              testID="delete-vault-photo-button"
              onPress={() => handleRequestDelete(selectedPhoto)}
              disabled={deletingPhotoName === selectedPhoto.name}
              style={[
                styles.deleteButton,
                { backgroundColor: theme.dangerSolid },
              ]}
              accessibilityRole="button"
              accessibilityState={{
                disabled: deletingPhotoName === selectedPhoto.name,
              }}
            >
              {deletingPhotoName === selectedPhoto.name ? (
                <ActivityIndicator color={theme.dangerSolidText} />
              ) : (
                <Text
                  style={[
                    styles.deleteButtonText,
                    { color: theme.dangerSolidText },
                  ]}
                >
                  Hapus Foto
                </Text>
              )}
            </Pressable>
          </View>
        ) : isLoading ? (
          <View testID="vault-loading" style={styles.statePanel}>
            <ActivityIndicator color={theme.accent} />
            <View style={[styles.skeleton, { backgroundColor: theme.border }]} />
            <View
              style={[
                styles.skeleton,
                styles.shortSkeleton,
                { backgroundColor: theme.border },
              ]}
            />
          </View>
        ) : loadError ? (
          <View testID="vault-error" style={styles.statePanel}>
            <Text style={[styles.stateText, { color: theme.dangerText }]}>
              {loadError}
            </Text>
            <Pressable
              testID="retry-vault-load-button"
              onPress={handleRetry}
              style={[styles.primaryButton, { backgroundColor: theme.accent }]}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.primaryButtonText,
                  { color: theme.accentSolidText },
                ]}
              >
                Coba Lagi
              </Text>
            </Pressable>
          </View>
        ) : photos.length === 0 ? (
          <View testID="vault-empty" style={styles.statePanel}>
            <Ionicons
              name="folder-open-outline"
              size={32}
              color={theme.textMuted}
            />
            <Text style={[styles.stateText, { color: theme.textSecondary }]}>
              Belum ada foto laporan tersimpan.
            </Text>
          </View>
        ) : (
          <FlatList
            testID="vault-photo-list"
            data={photos}
            renderItem={renderPhoto}
            keyExtractor={keyExtractor}
            contentContainerStyle={styles.listContent}
            initialNumToRender={8}
            windowSize={5}
          />
        )}
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    minHeight: 56,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 12,
    gap: 8,
  },
  photoRow: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderWidth: 1,
    borderRadius: 12,
    gap: 10,
  },
  thumbnail: {
    width: 58,
    height: 58,
    borderRadius: 8,
    backgroundColor: '#090D17',
  },
  photoInfo: {
    flex: 1,
    gap: 4,
  },
  photoName: {
    fontSize: 13,
    fontWeight: '700',
  },
  photoSize: {
    fontSize: 11,
  },
  viewer: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    gap: 12,
  },
  fullPhoto: {
    flex: 1,
    width: '100%',
    backgroundColor: '#090D17',
    borderRadius: 12,
  },
  deleteButton: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  deleteButtonText: {
    fontWeight: '800',
  },
  statePanel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  stateText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  skeleton: {
    width: '90%',
    height: 60,
    borderRadius: 12,
    opacity: 0.4,
  },
  shortSkeleton: {
    width: '55%',
    height: 12,
  },
  primaryButton: {
    minHeight: 44,
    minWidth: 120,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  primaryButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
