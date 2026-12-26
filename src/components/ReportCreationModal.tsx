import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import ViewShot, {
  type ViewShotRef,
} from 'react-native-view-shot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  loadReporterIdentity,
  ReporterIdentity,
  saveReporterIdentity,
} from '../services/reporterIdentity';
import { lookupLocationName } from '../services/reverseGeocoding';
import type { LocationLookupResult } from '../services/reverseGeocoding';
import { selectLocationError, selectPermissionState, useCivicStore } from '../store/useCivicStore';
import { ThemeColors } from '../theme/colors';
import {
  Coordinates,
  CivicReport,
  LocationPermissionState,
  ReportCategory,
} from '../types/civic';
import { formatWatermark } from '../utils/watermark';
import {
  saveWatermarkedPhoto,
  validateWatermarkedPhotoCapture,
} from '../services/documentVault';
import { REPORT_CATEGORY_OPTIONS } from '../data/reportCategories';

interface ReportCreationModalProps {
  visible: boolean;
  theme: ThemeColors;
  initialCategory?: ReportCategory;
  refreshCurrentLocation: () => Promise<Coordinates | null>;
  onClose: () => void;
  onSave: (report: CivicReport) => void;
}

interface AccessIssue {
  permission: 'camera' | 'location';
  canAskAgain: boolean;
  message: string;
}

type LocationLookupState =
  | LocationLookupResult
  | {
      status: 'searching';
      locationName: null;
      message: string;
    };

const CATEGORY_TITLES: Record<ReportCategory, string> = {
  road_damage: 'Jalan Berlubang',
  flooding: 'Banjir',
  fallen_tree: 'Pohon Tumbang',
  streetlight_out: 'Lampu Jalan Mati',
  broken_bridge: 'Jembatan Rusak',
  drainage_clog: 'Drainase Tersumbat',
  landslide: 'Tanah Longsor',
  waste_accumulation: 'Sampah Menumpuk',
  facility_damage: 'Kerusakan Fasilitas Umum',
  other: 'Lainnya',
};

const WATERMARK_CAPTURE_OPTIONS = {
  format: 'jpg',
  quality: 0.92,
  result: 'tmpfile',
} as const;

function createReportId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function removeTemporaryPhoto(uri: string | null): void {
  if (!uri || !uri.startsWith('file://')) {
    return;
  }
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    console.error('Unable to remove a temporary report photo.');
  }
}

function permissionStateIsBlocked(state: LocationPermissionState): boolean {
  return state === 'blocked';
}

export const ReportCreationModal = React.memo(function ReportCreationModal({
  visible,
  theme,
  initialCategory = 'road_damage',
  refreshCurrentLocation,
  onClose,
  onSave,
}: ReportCreationModalProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;
  const [, requestCameraPermission, getCameraPermission] =
    useCameraPermissions();
  const locationPermissionState = useCivicStore(selectPermissionState);
  const locationError = useCivicStore(selectLocationError);
  const cameraRef = useRef<CameraView | null>(null);
  const viewShotRef = useRef<ViewShotRef | null>(null);
  const draftPhotoUriRef = useRef<string | null>(null);
  const flowActiveRef = useRef(false);
  const prepareFlowRef = useRef<
    (isActive: () => boolean) => Promise<void>
  >(async () => undefined);
  const identityEditedRef = useRef(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isImageLoaded, setIsImageLoaded] = useState(false);
  const [isWatermarkTextReady, setIsWatermarkTextReady] = useState(false);
  const [isIdentityLoading, setIsIdentityLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [screen, setScreen] = useState<'camera' | 'form'>('camera');
  const [accessIssue, setAccessIssue] = useState<AccessIssue | null>(null);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [locationLookup, setLocationLookup] =
    useState<LocationLookupState | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoDimensions, setPhotoDimensions] = useState({
    width: 4,
    height: 3,
  });
  const [capturedAt, setCapturedAt] = useState<Date | null>(null);
  const [category, setCategory] = useState<ReportCategory>('road_damage');
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');

  const setDraftPhotoUri = useCallback((uri: string | null) => {
    draftPhotoUriRef.current = uri;
    setPhotoUri(uri);
  }, []);

  const prepareCameraAndLocation = useCallback(
    async (isActive: () => boolean) => {
      setIsPreparing(true);
      setAccessIssue(null);
      setFlowError(null);

      try {
        let permission = await getCameraPermission();
        if (!isActive()) {
          return;
        }

        if (!permission.granted && permission.canAskAgain) {
          permission = await requestCameraPermission();
          if (!isActive()) {
            return;
          }
        }

        if (!permission.granted) {
          setAccessIssue({
            permission: 'camera',
            canAskAgain: permission.canAskAgain,
            message: permission.canAskAgain
              ? 'Izin kamera diperlukan untuk mengambil foto laporan.'
              : 'Izin kamera diblokir. Aktifkan kamera melalui Pengaturan perangkat.',
          });
          return;
        }

        const currentCoordinates = await refreshCurrentLocation();
        if (!isActive()) {
          return;
        }

        if (!currentCoordinates) {
          const storeState = useCivicStore.getState();
          const blocked = permissionStateIsBlocked(storeState.permissionState);
          setAccessIssue({
            permission: 'location',
            canAskAgain: !blocked,
            message:
              storeState.locationError ??
              'Lokasi GPS diperlukan untuk memberi watermark pada foto laporan.',
          });
          return;
        }

        setCoordinates(currentCoordinates);
        setLocationLookup({
          status: 'searching',
          locationName: null,
          message: 'Mencari nama lokasi...',
        });
        setIsCameraReady(false);
        setIsPreparing(false);
        const lookupResult = await lookupLocationName(currentCoordinates).catch(
          (error: unknown): LocationLookupResult => {
            console.error('Unable to look up the report location.', error);
            return {
              status: 'unavailable',
              locationName: null,
              message:
                'Nama lokasi tidak tersedia. Foto tetap memakai tanggal, waktu, dan koordinat.',
            };
          }
        );
        if (isActive()) {
          setLocationLookup(lookupResult);
        }
      } catch {
        if (isActive()) {
          setFlowError(
            'Kamera atau lokasi tidak dapat disiapkan. Periksa izin dan coba lagi.'
          );
        }
      } finally {
        if (isActive()) {
          setIsPreparing(false);
        }
      }
    },
    [getCameraPermission, refreshCurrentLocation, requestCameraPermission]
  );

  prepareFlowRef.current = prepareCameraAndLocation;

  useEffect(() => {
    if (!visible) {
      return;
    }

    let isActive = true;
    flowActiveRef.current = true;
    setScreen('camera');
    setCoordinates(null);
    setLocationLookup(null);
    setPhotoUri(null);
    draftPhotoUriRef.current = null;
    setCapturedAt(null);
    setAccessIssue(null);
    setFlowError(null);
    setSaveError(null);
    setIsCameraReady(false);
    setIsImageLoaded(false);
    setIsWatermarkTextReady(false);
    void prepareFlowRef.current(() => isActive);

    return () => {
      isActive = false;
      flowActiveRef.current = false;
      cameraRef.current = null;
    };
  }, [visible]);

  useEffect(() => {
    if (visible) {
      setCategory(initialCategory);
    }
  }, [initialCategory, visible]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    let isActive = true;
    identityEditedRef.current = false;
    setIdentityError(null);
    setIsIdentityLoading(true);

    void loadReporterIdentity()
      .then((identity) => {
        if (isActive && identity && !identityEditedRef.current) {
          setReporterName(identity.name);
          setReporterPhone(identity.phone);
        }
      })
      .catch(() => {
        if (isActive) {
          setIdentityError(
            'Identitas tersimpan tidak dapat dibaca. Periksa atau isi ulang data pelapor.'
          );
        }
      })
      .finally(() => {
        if (isActive) {
          setIsIdentityLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [visible]);

  useEffect(
    () => () => {
      removeTemporaryPhoto(draftPhotoUriRef.current);
      draftPhotoUriRef.current = null;
    },
    []
  );

  const handleRetryPermissions = useCallback(() => {
    setAccessIssue(null);
    void prepareCameraAndLocation(() => flowActiveRef.current);
  }, [prepareCameraAndLocation]);

  const handleOpenSettings = useCallback(async () => {
    try {
      await Linking.openSettings();
    } catch {
      setFlowError(
        'Pengaturan perangkat tidak dapat dibuka. Buka Pengaturan secara manual.'
      );
    }
  }, []);

  const handleCameraReady = useCallback(() => {
    setIsCameraReady(true);
  }, []);

  const handleCameraMountError = useCallback(() => {
    setFlowError(
      'Kamera perangkat tidak dapat dimulai. Tutup aplikasi kamera lain lalu coba lagi.'
    );
  }, []);

  const handleTakePhoto = useCallback(async () => {
    if (
      !cameraRef.current ||
      !isCameraReady ||
      isCapturing ||
      !coordinates ||
      !locationLookup ||
      locationLookup.status === 'searching'
    ) {
      return;
    }

    setIsCapturing(true);
    setFlowError(null);
    try {
      const timestamp = new Date();
      const picture = await cameraRef.current.takePictureAsync({
        quality: 0.95,
        exif: false,
      });
      draftPhotoUriRef.current = picture.uri;
      setPhotoUri(picture.uri);
      setCapturedAt(timestamp);
      setPhotoDimensions({ width: picture.width, height: picture.height });
      setIsImageLoaded(false);
      setIsWatermarkTextReady(false);
      setScreen('form');
    } catch {
      setFlowError('Foto gagal diambil. Pastikan kamera siap lalu coba lagi.');
    } finally {
      setIsCapturing(false);
    }
  }, [coordinates, isCameraReady, isCapturing, locationLookup]);

  const handleImageLoaded = useCallback(() => {
    setIsImageLoaded(true);
  }, []);

  const handleWatermarkTextLayout = useCallback(() => {
    setIsWatermarkTextReady(true);
  }, []);

  const handleImageError = useCallback(() => {
    setIsImageLoaded(false);
    setIsWatermarkTextReady(false);
    setSaveError('Foto tidak dapat ditampilkan. Ambil foto kembali.');
  }, []);

  const handleRetakePhoto = useCallback(() => {
    removeTemporaryPhoto(photoUri);
    setDraftPhotoUri(null);
    setCapturedAt(null);
    setIsImageLoaded(false);
    setIsWatermarkTextReady(false);
    setIsCameraReady(false);
    setSaveError(null);
    setScreen('camera');
  }, [photoUri, setDraftPhotoUri]);

  const handleReporterNameChange = useCallback((value: string) => {
    identityEditedRef.current = true;
    setReporterName(value);
  }, []);

  const handleReporterPhoneChange = useCallback((value: string) => {
    identityEditedRef.current = true;
    setReporterPhone(value);
  }, []);

  const handleClose = useCallback(() => {
    if (isSaving) {
      return;
    }
    removeTemporaryPhoto(draftPhotoUriRef.current);
    draftPhotoUriRef.current = null;
    setPhotoUri(null);
    onClose();
  }, [isSaving, onClose]);

  const handleSaveReport = useCallback(async () => {
    if (
      !photoUri ||
      !coordinates ||
      !capturedAt ||
      !locationLookup ||
      locationLookup.status === 'searching' ||
      !viewShotRef.current ||
      !isImageLoaded ||
      !isWatermarkTextReady
    ) {
      setSaveError('Pastikan foto dan watermark sudah siap sebelum menyimpan.');
      return;
    }
    const viewShot = viewShotRef.current;
    if (!viewShot) {
      setSaveError('Pastikan foto dan watermark sudah siap sebelum menyimpan.');
      return;
    }

    const trimmedDescription = description.trim();
    const identity: ReporterIdentity = {
      name: reporterName.trim(),
      phone: reporterPhone.trim(),
    };
    if (!trimmedDescription) {
      setSaveError('Tambahkan deskripsi laporan.');
      return;
    }
    if (!identity.name || !/^[+0-9()\s-]{8,24}$/.test(identity.phone)) {
      setSaveError('Isi nama dan nomor HP yang valid.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    let temporaryWatermarkedUri: string | null = null;
    try {
      await saveReporterIdentity(identity);
      const reportId = createReportId();
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      });
      temporaryWatermarkedUri = await viewShot.capture();
      validateWatermarkedPhotoCapture(temporaryWatermarkedUri);
      const savedPhotoUri = await saveWatermarkedPhoto(
        temporaryWatermarkedUri,
        reportId
      );
      temporaryWatermarkedUri = null;

      const report: CivicReport = {
        id: reportId,
        title: CATEGORY_TITLES[category],
        description: trimmedDescription,
        category,
        severity: 'low',
        status: 'pending',
        coordinate: coordinates,
        address: `${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}`,
        ...(locationLookup.locationName
          ? { locationName: locationLookup.locationName }
          : {}),
        reportedAt: capturedAt.toISOString(),
        reporterName: identity.name,
        upvotes: 0,
        photoUri: savedPhotoUri,
      };

      removeTemporaryPhoto(photoUri);
      setDraftPhotoUri(null);
      onSave(report);
    } catch (error) {
      console.error('Unable to save the report or watermarked photo.', error);
      setSaveError(
        error instanceof Error &&
          error.message.startsWith('Hasil foto ber-watermark')
          ? error.message
          : 'Laporan atau foto gagal disimpan. Periksa ruang penyimpanan dan coba lagi.'
      );
    } finally {
      removeTemporaryPhoto(temporaryWatermarkedUri);
      setIsSaving(false);
    }
  }, [
    capturedAt,
    category,
    coordinates,
    description,
    isImageLoaded,
    isWatermarkTextReady,
    locationLookup,
    onSave,
    photoUri,
    reporterName,
    reporterPhone,
    setDraftPhotoUri,
  ]);
  const hasWatermarkedCaptureError =
    saveError?.startsWith('Hasil foto ber-watermark') ?? false;

  const watermark = useMemo(
    () =>
      coordinates && capturedAt
          ? formatWatermark(
              coordinates,
              capturedAt.getTime(),
              locationLookup?.locationName
            )
        : null,
      [capturedAt, coordinates, locationLookup?.locationName]
  );
  const isLocationLookupPending =
      !locationLookup || locationLookup.status === 'searching';
  const canOpenSettings =
    accessIssue !== null &&
    ((accessIssue.permission === 'camera' && !accessIssue.canAskAgain) ||
      (accessIssue.permission === 'location' &&
        permissionStateIsBlocked(locationPermissionState)));

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={handleClose}
      testID="report-creation-modal"
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View
          testID="report-creation-safe-area"
          entering={FadeIn.duration(180)}
          style={[
            styles.container,
            {
              backgroundColor: theme.background,
              paddingTop: insets.top,
              paddingBottom: insets.bottom,
            },
          ]}
        >
        <View
          style={[
            styles.header,
            { backgroundColor: theme.surface, borderBottomColor: theme.border },
          ]}
        >
          <Text style={[styles.title, { color: theme.text }]}>
            {screen === 'camera' ? 'Foto Laporan' : 'Buat Laporan'}
          </Text>
          <Pressable
            testID="close-report-modal-button"
            onPress={handleClose}
            disabled={isSaving}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel="Tutup form laporan"
            accessibilityState={{ disabled: isSaving }}
          >
            <Ionicons name="close" size={22} color={theme.text} />
          </Pressable>
        </View>

        {screen === 'camera' ? (
          <View style={styles.cameraScreen}>
            <View
              testID="report-selected-category"
              style={[
                styles.selectedCategory,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Ionicons
                name="pricetag-outline"
                size={16}
                color={theme.categoryColors[category]}
              />
              <Text style={[styles.bodyText, { color: theme.text }]}>
                Kategori: {CATEGORY_TITLES[category]}
              </Text>
            </View>
            {isPreparing ? (
              <View
                testID="report-camera-loading"
                style={[
                  styles.permissionPanel,
                  isLandscape && styles.widePanel,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <ActivityIndicator color={theme.accent} />
                <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
                  Memeriksa izin kamera dan mengambil lokasi GPS...
                </Text>
              </View>
            ) : accessIssue ? (
              <View
                testID="report-permission-error"
                style={[
                  styles.permissionPanel,
                  isLandscape && styles.widePanel,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={28}
                  color={theme.dangerText}
                />
                <Text style={[styles.bodyText, { color: theme.text }]}>
                  {accessIssue.message}
                </Text>
                {canOpenSettings ? (
                  <Pressable
                    testID={`open-${accessIssue.permission}-settings-button`}
                    onPress={() => void handleOpenSettings()}
                    style={[
                      styles.primaryButton,
                      { backgroundColor: theme.accent },
                    ]}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.primaryButtonText,
                        { color: theme.accentSolidText },
                      ]}
                    >
                      Buka Pengaturan
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  testID="retry-report-permissions-button"
                  onPress={handleRetryPermissions}
                  style={[
                    styles.secondaryButton,
                    { borderColor: theme.border },
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
                    Coba Lagi
                  </Text>
                </Pressable>
              </View>
            ) : flowError ? (
              <View
                testID="report-camera-error"
                style={[
                  styles.permissionPanel,
                  isLandscape && styles.widePanel,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.bodyText, { color: theme.dangerText }]}>
                  {flowError}
                </Text>
                <Pressable
                  testID="retry-report-permissions-button"
                  onPress={handleRetryPermissions}
                  style={[
                    styles.primaryButton,
                    { backgroundColor: theme.accent },
                  ]}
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
            ) : coordinates ? (
              <>
                <View
                  style={[
                    styles.cameraFrame,
                    isLandscape && styles.cameraFrameLandscape,
                  ]}
                >
                  <CameraView
                    ref={cameraRef}
                    style={StyleSheet.absoluteFill}
                    facing="back"
                    mode="picture"
                    onCameraReady={handleCameraReady}
                    onMountError={handleCameraMountError}
                  />
                </View>
                <Text
                  testID="report-camera-location"
                  style={[styles.locationText, { color: theme.textSecondary }]}
                >
                  Lokasi GPS: {coordinates.latitude.toFixed(6)},{' '}
                  {coordinates.longitude.toFixed(6)}
                </Text>
                {locationLookup ? (
                  <View
                    testID="report-location-lookup"
                    style={[
                      styles.locationLookupPanel,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    {locationLookup.status === 'searching' ? (
                      <ActivityIndicator
                        testID="report-location-lookup-spinner"
                        size="small"
                        color={theme.accent}
                      />
                    ) : null}
                    <View style={styles.locationLookupCopy}>
                      <Text
                        testID="report-location-lookup-message"
                        style={[
                          styles.bodyText,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {locationLookup.message}
                      </Text>
                      <Text
                        testID="report-location-privacy-notice"
                        style={[
                          styles.locationAttribution,
                          { color: theme.textMuted },
                        ]}
                      >
                        Koordinat dikirim ke OpenStreetMap saat alamat dicari.
                      </Text>
                      {locationLookup.locationName ? (
                        <Text
                          testID="report-location-name-preview"
                          style={[
                            styles.bodyText,
                            { color: theme.text },
                          ]}
                        >
                          {locationLookup.locationName.replace(/\n/g, ' · ')}
                        </Text>
                      ) : null}
                      {locationLookup.status === 'found' ? (
                        <Text
                          testID="report-location-attribution"
                          style={[
                            styles.locationAttribution,
                            { color: theme.textMuted },
                          ]}
                        >
                          © OpenStreetMap contributors
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}
                {flowError ? (
                  <Text style={[styles.errorText, { color: theme.dangerText }]}>
                    {flowError}
                  </Text>
                ) : null}
                <Pressable
                  testID="take-report-photo-button"
                  onPress={handleTakePhoto}
                  disabled={
                    !isCameraReady || isCapturing || isLocationLookupPending
                  }
                  style={[
                    styles.primaryButton,
                    { backgroundColor: theme.accent },
                    (!isCameraReady ||
                      isCapturing ||
                      isLocationLookupPending) &&
                      styles.disabledButton,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{
                    disabled:
                      !isCameraReady || isCapturing || isLocationLookupPending,
                  }}
                >
                  {isCapturing ? (
                    <ActivityIndicator color={theme.accentSolidText} />
                  ) : (
                    <Text
                      style={[
                        styles.primaryButtonText,
                        { color: theme.accentSolidText },
                      ]}
                    >
                      Ambil Foto
                    </Text>
                  )}
                </Pressable>
              </>
            ) : null}
            {locationError && accessIssue?.permission === 'location' ? (
              <Text style={[styles.errorText, { color: theme.dangerText }]}>
                {locationError}
              </Text>
            ) : null}
          </View>
        ) : (
          <ScrollView
            testID="report-form-scroll"
            contentContainerStyle={[
              styles.formContent,
              isLandscape && styles.formContentLandscape,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {photoUri && coordinates && capturedAt && watermark ? (
              <ViewShot
                ref={viewShotRef}
                options={WATERMARK_CAPTURE_OPTIONS}
                style={[
                  styles.photoFrame,
                  {
                    aspectRatio: photoDimensions.width / photoDimensions.height,
                  },
                ]}
              >
                <Image
                  testID="captured-report-photo"
                  source={{ uri: photoUri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="contain"
                  onLoad={handleImageLoaded}
                  onError={handleImageError}
                />
                <View
                  testID="watermark-overlay"
                  style={styles.watermarkOverlay}
                  pointerEvents="none"
                >
                  <Text
                    testID="watermark-text"
                    onLayout={handleWatermarkTextLayout}
                    style={styles.watermarkText}
                  >
                    {watermark}
                  </Text>
                </View>
              </ViewShot>
            ) : null}
            {locationLookup?.status === 'found' ? (
              <Text
                testID="report-location-attribution"
                style={[
                  styles.locationAttribution,
                  { color: theme.textMuted },
                ]}
              >
                © OpenStreetMap contributors
              </Text>
            ) : null}
            {locationLookup && locationLookup.status !== 'found' ? (
              <Text
                testID="report-location-fallback-message"
                style={[styles.bodyText, { color: theme.textSecondary }]}
              >
                {locationLookup.message}
              </Text>
            ) : null}
            {!isImageLoaded && photoUri ? (
              <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
                Menyiapkan foto...
              </Text>
            ) : null}

            <Text style={[styles.fieldLabel, { color: theme.text }]}>
              Kategori
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryRow}
            >
              {REPORT_CATEGORY_OPTIONS.map((option) => {
                const selected = category === option.value;
                return (
                  <Pressable
                    key={option.value}
                    testID={`report-category-${option.value}`}
                    onPress={() => setCategory(option.value)}
                    style={[
                      styles.categoryChip,
                      {
                        backgroundColor: selected
                          ? theme.accentSoft
                          : theme.surface,
                        borderColor: selected ? theme.accent : theme.border,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        { color: selected ? theme.accentText : theme.text },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>
              Deskripsi
            </Text>
            <TextInput
              testID="report-description-input"
              value={description}
              onChangeText={setDescription}
              placeholder="Jelaskan kondisi dan dampaknya"
              placeholderTextColor={theme.textMuted}
              multiline
              maxLength={500}
              textAlignVertical="top"
              style={[
                styles.textInput,
                styles.descriptionInput,
                {
                  color: theme.text,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: theme.text }]}>
              Lokasi GPS
            </Text>
            <Text
              testID="report-form-location"
              style={[styles.locationText, { color: theme.textSecondary }]}
            >
              {coordinates
                ? `${coordinates.latitude.toFixed(6)}, ${coordinates.longitude.toFixed(6)}`
                : 'Lokasi tidak tersedia'}
            </Text>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>
              Identitas Pelapor
            </Text>
            {isIdentityLoading ? (
              <View testID="report-identity-skeleton" style={styles.skeletonRow}>
                <ActivityIndicator color={theme.accent} />
                <Text style={[styles.bodyText, { color: theme.textMuted }]}>
                  Memuat identitas tersimpan...
                </Text>
              </View>
            ) : null}
            <TextInput
              testID="reporter-name-input"
              value={reporterName}
              onChangeText={handleReporterNameChange}
              placeholder="Nama"
              placeholderTextColor={theme.textMuted}
              maxLength={80}
              style={[
                styles.textInput,
                {
                  color: theme.text,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            />
            <TextInput
              testID="reporter-phone-input"
              value={reporterPhone}
              onChangeText={handleReporterPhoneChange}
              placeholder="Nomor HP"
              placeholderTextColor={theme.textMuted}
              keyboardType="phone-pad"
              maxLength={24}
              style={[
                styles.textInput,
                {
                  color: theme.text,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            />
            {identityError ? (
              <Text style={[styles.errorText, { color: theme.dangerText }]}>
                {identityError}
              </Text>
            ) : null}
            {saveError ? (
              <View style={styles.saveErrorBlock}>
                <Text
                  testID="report-save-error"
                  style={[styles.errorText, { color: theme.dangerText }]}
                  accessibilityRole="alert"
                >
                  {saveError}
                </Text>
                {hasWatermarkedCaptureError ? (
                  <Pressable
                    testID="retake-report-photo-button"
                    onPress={handleRetakePhoto}
                    style={({ pressed }) => [
                      styles.retakeButton,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                      },
                      pressed && styles.pressedButton,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Ambil foto laporan kembali"
                  >
                    <Text
                      style={[
                        styles.retakeButtonText,
                        { color: theme.accentText },
                      ]}
                    >
                      Ambil Foto Ulang
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <Pressable
              testID="save-report-button"
              onPress={() => void handleSaveReport()}
              disabled={isSaving || !isImageLoaded || !isWatermarkTextReady}
              style={[
                styles.primaryButton,
                { backgroundColor: theme.accent },
                (isSaving || !isImageLoaded || !isWatermarkTextReady) &&
                  styles.disabledButton,
              ]}
              accessibilityRole="button"
              accessibilityState={{
                disabled:
                  isSaving || !isImageLoaded || !isWatermarkTextReady,
              }}
            >
              {isSaving ? (
                <ActivityIndicator color={theme.accentSolidText} />
              ) : (
                <Text
                  style={[
                    styles.primaryButtonText,
                    { color: theme.accentSolidText },
                  ]}
                >
                  Simpan Laporan
                </Text>
              )}
            </Pressable>
          </ScrollView>
        )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
});



const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraScreen: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    gap: 14,
  },
  selectedCategory: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
    gap: 8,
  },
  cameraFrame: {
    height: '68%',
    minHeight: 260,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#090D17',
  },
  permissionPanel: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 14,
  },
  widePanel: {
    width: '75%',
    alignSelf: 'center',
  },
  cameraFrameLandscape: {
    width: '75%',
    height: '52%',
    minHeight: 160,
    maxHeight: 420,
    alignSelf: 'center',
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  locationText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  locationLookupPanel: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  locationLookupCopy: {
    flex: 1,
    gap: 3,
  },
  locationAttribution: {
    fontSize: 10,
    lineHeight: 14,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  saveErrorBlock: {
    alignItems: 'stretch',
    gap: 8,
  },
  retakeButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
  },
  retakeButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
  pressedButton: {
    opacity: 0.72,
  },
  primaryButton: {
    minHeight: 48,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.55,
  },
  formContent: {
    padding: 16,
    paddingBottom: 30,
    gap: 10,
  },
  formContentLandscape: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  photoFrame: {
    width: '100%',
    maxHeight: 300,
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: '#090D17',
  },
  watermarkOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  watermarkText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'right',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  fieldLabel: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '800',
  },
  categoryRow: {
    gap: 8,
    paddingVertical: 2,
  },
  categoryChip: {
    minHeight: 40,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  textInput: {
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 10,
    fontSize: 14,
  },
  descriptionInput: {
    minHeight: 88,
  },
  skeletonRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
