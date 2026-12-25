import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useCallback, useEffect, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  deleteVaultDocument,
  importVaultDocument,
  listVaultDocuments,
} from '../services/documentVault';
import type { VaultDocument } from '../services/documentVault';
import type { ThemeColors } from '../theme/colors';

interface DocumentVaultTabProps {
  theme: ThemeColors;
  refreshKey: number;
  onTakePhoto: () => void;
  onPhotoDeleted: (photoUri: string) => void;
}

function formatFileSize(size: number | null): string {
  if (size === null) {
    return 'Ukuran tidak tersedia';
  }
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatFileDate(timestamp: number | null): string {
  if (timestamp === null || !Number.isFinite(timestamp)) {
    return 'Tanggal tidak tersedia';
  }
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) {
    return 'Tanggal tidak tersedia';
  }
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const DocumentVaultTab = React.memo(function DocumentVaultTab({
  theme,
  refreshKey,
  onTakePhoto,
  onPhotoDeleted,
}: DocumentVaultTabProps) {
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [selectedImage, setSelectedImage] = useState<VaultDocument | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError(null);

    void listVaultDocuments()
      .then((items) => {
        if (active) {
          setDocuments(items);
        }
      })
      .catch((error: unknown) => {
        console.error('Unable to load files from Document Vault.', error);
        if (active) {
          setLoadError(
            'Document Vault tidak dapat dimuat. Periksa penyimpanan lalu coba lagi.'
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [refreshKey, reloadKey]);

  const handleRetry = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  const handleChooseFile = useCallback(async () => {
    if (isImporting) {
      return;
    }

    setIsImporting(true);
    setLoadError(null);
    setActionError(null);
    setFeedback(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled) {
        return;
      }

      const asset = result.assets[0];
      if (!asset) {
        throw new Error('Tidak ada berkas yang dipilih.');
      }

      const saved = await importVaultDocument(
        asset.uri,
        asset.name,
        asset.mimeType,
        asset.size
      );
      setFeedback(`${saved.name} disalin ke Document Vault di perangkat ini.`);
      handleRetry();
    } catch (error) {
      console.error('Unable to import a file into Document Vault.', error);
      setActionError(
        error instanceof Error
          ? error.message
          : 'Berkas tidak dapat disalin ke Document Vault.'
      );
    } finally {
      setIsImporting(false);
    }
  }, [handleRetry, isImporting]);

  const handleDeleteConfirmed = useCallback(
    async (document: VaultDocument) => {
      setDeletingName(document.name);
      setLoadError(null);
      setActionError(null);
      setFeedback(null);
      try {
        await deleteVaultDocument(document.name);
        onPhotoDeleted(document.uri);
        setDocuments((current) =>
          current.filter((item) => item.name !== document.name)
        );
        setSelectedImage(null);
        setFeedback(`${document.name} dihapus dari Document Vault.`);
      } catch (error) {
        console.error('Unable to delete a Document Vault file.', error);
        setActionError(
          'Berkas tidak dapat dihapus. Periksa penyimpanan lalu coba lagi.'
        );
      } finally {
        setDeletingName(null);
      }
    },
    [onPhotoDeleted]
  );

  const handleRequestDelete = useCallback(
    (document: VaultDocument) => {
      Alert.alert(
        'Hapus berkas?',
        `${document.name} akan dihapus permanen dari Document Vault.`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Hapus',
            style: 'destructive',
            onPress: () => void handleDeleteConfirmed(document),
          },
        ]
      );
    },
    [handleDeleteConfirmed]
  );

  const handleOpenImage = useCallback((document: VaultDocument) => {
    setSelectedImage(document);
  }, []);

  const keyExtractor = useCallback((item: VaultDocument) => item.name, []);
  const renderDocument = useCallback(
    ({ item }: { item: VaultDocument }) => (
      <VaultDocumentCard
        document={item}
        theme={theme}
        isDeleting={deletingName === item.name}
        onOpenImage={handleOpenImage}
        onRequestDelete={handleRequestDelete}
      />
    ),
    [deletingName, handleOpenImage, handleRequestDelete, theme]
  );

  return (
    <View
      testID="document-vault-tab"
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <View style={styles.intro}>
        <View style={styles.introText}>
          <Text style={[styles.title, { color: theme.text }]}>
            Document Vault
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Foto dan berkas disimpan lokal di perangkat ini.
          </Text>
        </View>
        <Ionicons name="folder-open-outline" size={26} color={theme.accent} />
      </View>

      <View style={styles.actions}>
        <VaultActionButton
          testID="take-photo-from-vault"
          label="Ambil Foto"
          icon="camera-outline"
          theme={theme}
          disabled={isImporting}
          onPress={onTakePhoto}
        />
        <VaultActionButton
          testID="pick-vault-file"
          label={isImporting ? 'Menyalin…' : 'Pilih Berkas'}
          icon="document-attach-outline"
          theme={theme}
          disabled={isImporting}
          onPress={() => void handleChooseFile()}
        />
      </View>
      <Text style={[styles.actionHint, { color: theme.textMuted }]}>
        Ambil Foto membuka kamera laporan yang sudah ada. Pilih Berkas menerima
        PDF dan gambar hingga 10 MB.
      </Text>

      {feedback ? (
        <Text
          testID="vault-feedback"
          style={[styles.feedback, { color: theme.safeText }]}
          accessibilityRole="alert"
        >
          {feedback}
        </Text>
      ) : null}
      {loadError || actionError ? (
        <View style={styles.errorRow}>
          <Text
            testID="vault-error"
            style={[styles.errorText, { color: theme.dangerText }]}
            accessibilityRole="alert"
          >
            {loadError ?? actionError}
          </Text>
          {loadError && !isLoading ? (
            <Pressable
              testID="retry-vault-load-button"
              onPress={handleRetry}
              style={({ pressed }) => [
                styles.retryButton,
                { borderColor: theme.border },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Coba muat ulang Document Vault"
            >
              <Text style={[styles.retryText, { color: theme.accentText }]}>
                Coba Lagi
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {isLoading && documents.length === 0 ? (
        <View testID="vault-loading" style={styles.statePanel}>
          <ActivityIndicator color={theme.accent} />
          <Text style={[styles.stateText, { color: theme.textMuted }]}>
            Memuat berkas…
          </Text>
        </View>
      ) : loadError && documents.length === 0 ? null : documents.length === 0 ? (
        <View testID="vault-empty" style={styles.statePanel}>
          <Ionicons
            name="documents-outline"
            size={32}
            color={theme.textMuted}
          />
          <Text style={[styles.stateTitle, { color: theme.text }]}>
            Belum ada berkas
          </Text>
          <Text style={[styles.stateText, { color: theme.textMuted }]}>
            Foto laporan dan berkas yang Anda pilih akan tampil di sini.
          </Text>
        </View>
      ) : (
        <FlatList
          testID="vault-document-list"
          style={styles.documentList}
          data={documents}
          renderItem={renderDocument}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.listContent}
          initialNumToRender={8}
          windowSize={5}
          refreshing={isLoading}
          onRefresh={handleRetry}
          showsVerticalScrollIndicator={false}
        />
      )}

      <Text style={[styles.privacyNote, { color: theme.textMuted }]}>
        Berkas di Vault tidak dienkripsi.
      </Text>

      <Modal
        visible={selectedImage !== null}
        animationType="fade"
        onRequestClose={() => setSelectedImage(null)}
        presentationStyle="fullScreen"
        testID="vault-image-preview-modal"
      >
        <SafeAreaView
          edges={['top', 'bottom']}
          style={[
            styles.previewContainer,
            { backgroundColor: theme.background },
          ]}
        >
          <View style={styles.previewHeader}>
            <Text
              numberOfLines={1}
              style={[styles.previewTitle, { color: theme.text }]}
            >
              {selectedImage?.name ?? 'Pratinjau gambar'}
            </Text>
            <Pressable
              testID="close-vault-image-preview"
              onPress={() => setSelectedImage(null)}
              style={[
                styles.previewCloseButton,
                { backgroundColor: theme.surfaceMuted },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Tutup pratinjau gambar"
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </Pressable>
          </View>
          {selectedImage ? (
            <Image
              testID="vault-image-preview"
              source={{ uri: selectedImage.uri }}
              style={styles.previewImage}
              resizeMode="contain"
              accessibilityLabel={`Pratinjau ${selectedImage.name}`}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </View>
  );
});

interface VaultDocumentCardProps {
  document: VaultDocument;
  theme: ThemeColors;
  isDeleting: boolean;
  onOpenImage: (document: VaultDocument) => void;
  onRequestDelete: (document: VaultDocument) => void;
}

const VaultDocumentCard = React.memo(function VaultDocumentCard({
  document,
  theme,
  isDeleting,
  onOpenImage,
  onRequestDelete,
}: VaultDocumentCardProps) {
  const isImage = document.type === 'image';
  const content = (
    <>
      {isImage ? (
        <Image source={{ uri: document.uri }} style={styles.thumbnail} />
      ) : (
        <View
          style={[
            styles.fileIcon,
            { backgroundColor: theme.accentSoft },
          ]}
        >
          <Ionicons name="document-text-outline" size={23} color={theme.accentText} />
          <Text style={[styles.fileTypeLabel, { color: theme.accentText }]}>
            PDF
          </Text>
        </View>
      )}
      <View style={styles.documentInfo}>
        <Text
          numberOfLines={1}
          style={[styles.documentName, { color: theme.text }]}
        >
          {document.name}
        </Text>
        <Text style={[styles.documentMeta, { color: theme.textMuted }]}>
          {formatFileSize(document.size)} · {formatFileDate(document.modifiedAt)}
        </Text>
      </View>
    </>
  );

  return (
    <View
      testID={`vault-document-${document.name}`}
      style={[
        styles.documentCard,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      {isImage ? (
        <Pressable
          onPress={() => onOpenImage(document)}
          style={styles.documentPreviewButton}
          accessibilityRole="button"
          accessibilityLabel={`Pratinjau gambar ${document.name}`}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.documentPreviewButton}>{content}</View>
      )}
      <Pressable
        testID={`delete-vault-document-${document.name}`}
        onPress={() => onRequestDelete(document)}
        disabled={isDeleting}
        style={({ pressed }) => [
          styles.deleteButton,
          { backgroundColor: theme.dangerBg },
          isDeleting && styles.disabled,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Hapus ${document.name}`}
        accessibilityState={{ disabled: isDeleting }}
      >
        {isDeleting ? (
          <ActivityIndicator size="small" color={theme.dangerText} />
        ) : (
          <Ionicons name="trash-outline" size={19} color={theme.dangerText} />
        )}
      </Pressable>
    </View>
  );
});

interface VaultActionButtonProps {
  testID: string;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  theme: ThemeColors;
  disabled: boolean;
  onPress: () => void;
}

const VaultActionButton = React.memo(function VaultActionButton({
  testID,
  label,
  icon,
  theme,
  disabled,
  onPress,
}: VaultActionButtonProps) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.actionButton,
        { backgroundColor: theme.accent, borderColor: theme.accent },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      {disabled && testID === 'pick-vault-file' ? (
        <ActivityIndicator size="small" color={theme.accentSolidText} />
      ) : (
        <Ionicons name={icon} size={19} color={theme.accentSolidText} />
      )}
      <Text style={[styles.actionButtonText, { color: theme.accentSolidText }]}>
        {label}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  intro: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  introText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 9,
  },
  actionButton: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 12,
    gap: 7,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '800',
  },
  actionHint: {
    paddingHorizontal: 16,
    paddingTop: 7,
    paddingBottom: 10,
    fontSize: 11,
    lineHeight: 16,
  },
  feedback: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    fontSize: 12,
    fontWeight: '700',
  },
  errorRow: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 7,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  retryButton: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '800',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  documentList: {
    flex: 1,
  },
  documentCard: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
    gap: 8,
  },
  documentPreviewButton: {
    flex: 1,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumbnail: {
    width: 58,
    height: 58,
    borderRadius: 9,
    backgroundColor: 'transparent',
  },
  fileIcon: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    gap: 1,
  },
  fileTypeLabel: {
    fontSize: 9,
    fontWeight: '900',
  },
  documentInfo: {
    flex: 1,
    gap: 5,
  },
  documentName: {
    fontSize: 13,
    fontWeight: '800',
  },
  documentMeta: {
    fontSize: 10,
    lineHeight: 15,
  },
  deleteButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  statePanel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 9,
  },
  stateTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  stateText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  privacyNote: {
    paddingHorizontal: 16,
    paddingTop: 5,
    paddingBottom: 8,
    fontSize: 10,
    textAlign: 'center',
  },
  previewContainer: {
    flex: 1,
    padding: 12,
  },
  previewHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
  },
  previewCloseButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  previewImage: {
    flex: 1,
    width: '100%',
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.72,
  },
});
