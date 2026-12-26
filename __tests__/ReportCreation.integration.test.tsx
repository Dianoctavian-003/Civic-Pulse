jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default
);

jest.mock('react-native-reanimated', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const AnimatedView = ({
    entering: _entering,
    ...props
  }: {
    entering?: unknown;
    [key: string]: unknown;
  }) => ReactLib.createElement(View, props);
  const transition = { duration: () => transition };
  return {
    __esModule: true,
    default: { View: AnimatedView },
    FadeIn: transition,
    FadeInDown: transition,
    cancelAnimation: jest.fn(),
    useAnimatedStyle: (factory: () => object) => factory(),
    useSharedValue: (value: number) => ({ value }),
    withRepeat: (animation: number) => animation,
    withTiming: (value: number) => value,
  };
});

const mockRequestCameraPermission = jest.fn();
const mockGetCameraPermission = jest.fn();
const mockTakePicture = jest.fn();
const mockOpenSettings = jest.fn();
const mockValidateWatermarkedPhotoCapture = jest.fn();
const mockLookupLocationName = jest.fn();

jest.mock('expo-camera', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const CameraView = ReactLib.forwardRef(
    (
      props: {
        onCameraReady?: () => void;
        onMountError?: () => void;
        style?: object;
      },
      ref: React.ForwardedRef<{ takePictureAsync: typeof mockTakePicture }>
    ) => {
      ReactLib.useImperativeHandle(
        ref,
        () => ({ takePictureAsync: mockTakePicture }),
        []
      );
      ReactLib.useEffect(() => {
        props.onCameraReady?.();
      }, [props.onCameraReady]);
      return ReactLib.createElement(View, { testID: 'mock-camera', style: props.style });
    }
  );

  return {
    CameraView,
    useCameraPermissions: () => [
      { granted: false, canAskAgain: true },
      mockRequestCameraPermission,
      mockGetCameraPermission,
    ],
  };
});

jest.mock('react-native-view-shot', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const captureRef = jest.fn().mockResolvedValue('file:///cache/watermarked.jpg');
  const ViewShot = ReactLib.forwardRef(
    (
      props: {
        children?: React.ReactNode;
        options?: object;
        style?: object;
      },
      ref: React.ForwardedRef<object>
    ) => {
      ReactLib.useImperativeHandle(
        ref,
        () => ({ capture: () => captureRef({}, props.options) }),
        [props.options]
      );
      return ReactLib.createElement(View, { style: props.style }, props.children);
    }
  );
  return { __esModule: true, default: ViewShot, captureRef };
});

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../src/services/documentVault', () => ({
  listVaultPhotos: jest.fn().mockResolvedValue([]),
  validateWatermarkedPhotoCapture: (...args: unknown[]) =>
    mockValidateWatermarkedPhotoCapture(...args),
  saveWatermarkedPhoto: jest
    .fn()
    .mockResolvedValue('file:///documents/vault/report-created.jpg'),
}));

jest.mock('../src/services/reverseGeocoding', () => ({
  lookupLocationName: (...args: unknown[]) => mockLookupLocationName(...args),
}));

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Linking, StyleSheet } from 'react-native';
import { ReportCreationModal } from '../src/components/ReportCreationModal';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useCivicStore } from '../src/store/useCivicStore';
import { LIGHT_THEME } from '../src/theme/colors';
import { CivicReport, Coordinates } from '../src/types/civic';
import type { LocationLookupResult } from '../src/services/reverseGeocoding';
import {
  saveWatermarkedPhoto,
} from '../src/services/documentVault';
import * as SecureStore from 'expo-secure-store';
import { captureRef } from 'react-native-view-shot';

const currentCoordinates: Coordinates = {
  latitude: -7.812345,
  longitude: 110.321987,
};

describe('Report creation integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockValidateWatermarkedPhotoCapture.mockReset();
    mockLookupLocationName.mockReset().mockResolvedValue({
      status: 'found',
      locationName:
        'Jalan Malioboro\nKecamatan Gondokusuman\nKota/Kabupaten Yogyakarta\nProvinsi Daerah Istimewa Yogyakarta',
      message: 'Nama lokasi ditemukan dari OpenStreetMap.',
    } satisfies LocationLookupResult);
    jest.spyOn(Linking, 'openSettings').mockImplementation(mockOpenSettings);
    useCivicStore.setState({
      permissionState: 'undetermined',
      locationError: null,
    });
    mockGetCameraPermission.mockResolvedValue({
      granted: false,
      canAskAgain: true,
    });
    mockRequestCameraPermission.mockResolvedValue({
      granted: true,
      canAskAgain: true,
    });
    mockTakePicture.mockResolvedValue({
      uri: 'file:///cache/captured.jpg',
      width: 1200,
      height: 900,
    });
    mockOpenSettings.mockResolvedValue(undefined);
  });

  it('requests access just in time, stamps the captured photo, and adds a report', async () => {
    let resolveLocationLookup!: (result: LocationLookupResult) => void;
    mockLookupLocationName.mockImplementationOnce(
      () =>
        new Promise<LocationLookupResult>((resolve) => {
          resolveLocationLookup = resolve;
        })
    );
    const onSave = jest.fn((report: CivicReport) =>
      useCivicStore.getState().addReport(report)
    );
    const refreshCurrentLocation = jest
      .fn<Promise<Coordinates | null>, []>()
      .mockResolvedValue(currentCoordinates);

    await render(
      <SafeAreaInsetsContext.Provider
        value={{ top: 28, bottom: 18, left: 0, right: 0 }}
      >
        <ReportCreationModal
          visible
          theme={LIGHT_THEME}
          refreshCurrentLocation={refreshCurrentLocation}
          onClose={jest.fn()}
          onSave={onSave}
        />
      </SafeAreaInsetsContext.Provider>
    );

    expect(
      StyleSheet.flatten(
        screen.getByTestId('report-creation-safe-area').props.style
      )
    ).toMatchObject({ paddingTop: 28, paddingBottom: 18 });
    await waitFor(() =>
      expect(screen.getByTestId('take-report-photo-button')).toBeTruthy()
    );
    expect(
      screen.getByTestId('report-location-lookup-message')
    ).toHaveTextContent('Mencari nama lokasi...');
    expect(
      screen.getByTestId('take-report-photo-button').props.accessibilityState
        .disabled
    ).toBe(true);
    await act(async () => {
      resolveLocationLookup({
        status: 'found',
        locationName:
          'Jalan Malioboro\nKecamatan Gondokusuman\nKota/Kabupaten Yogyakarta\nProvinsi Daerah Istimewa Yogyakarta',
        message: 'Nama lokasi ditemukan dari OpenStreetMap.',
      });
    });
    await waitFor(() =>
      expect(
        screen.getByTestId('take-report-photo-button').props.accessibilityState
          .disabled
      ).toBe(false)
    );
    expect(mockRequestCameraPermission).toHaveBeenCalledTimes(1);
    expect(refreshCurrentLocation).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('report-location-attribution')).toHaveTextContent(
      '© OpenStreetMap contributors'
    );

    await fireEvent.press(screen.getByTestId('take-report-photo-button'));
    const photo = screen.getByTestId('captured-report-photo');
    expect(
      screen.getByTestId('save-report-button').props.accessibilityState.disabled
    ).toBe(true);
    expect(captureRef).not.toHaveBeenCalled();
    await act(async () => {
      photo.props.onLoad();
    });
    expect(
      screen.getByTestId('save-report-button').props.accessibilityState.disabled
    ).toBe(true);
    await act(async () => {
      screen.getByTestId('watermark-text').props.onLayout();
    });
    await waitFor(() =>
      expect(
        screen.getByTestId('save-report-button').props.accessibilityState
          .disabled
      ).toBe(false)
    );

    expect(screen.getByTestId('watermark-overlay')).toHaveTextContent(
      /GPS: -7\.812345, 110\.321987/
    );
    expect(screen.getByTestId('watermark-overlay')).toHaveTextContent(
      /Jalan Malioboro/
    );
    expect(
      screen.getByTestId('report-form-location')
    ).toHaveTextContent('-7.812345, 110.321987');

    await fireEvent.changeText(
      screen.getByTestId('report-description-input'),
      'Lubang jalan membahayakan pengendara.'
    );
    await fireEvent.changeText(
      screen.getByTestId('reporter-name-input'),
      'Dian'
    );
    await fireEvent.changeText(
      screen.getByTestId('reporter-phone-input'),
      '+628123456789'
    );
    await fireEvent.press(screen.getByTestId('report-category-flooding'));
    expect(captureRef).not.toHaveBeenCalled();
    expect(
      screen.getByTestId('report-description-input').props.value
    ).toBe('Lubang jalan membahayakan pengendara.');
    expect(screen.getByTestId('reporter-name-input').props.value).toBe('Dian');
    expect(screen.getByTestId('reporter-phone-input').props.value).toBe(
      '+628123456789'
    );
    await fireEvent.press(screen.getByTestId('save-report-button'));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(captureRef).toHaveBeenCalledWith(
      expect.any(Object),
      { format: 'jpg', quality: 0.92, result: 'tmpfile' }
    );
    expect(saveWatermarkedPhoto).toHaveBeenCalledWith(
      'file:///cache/watermarked.jpg',
      expect.any(String)
    );
    expect(mockValidateWatermarkedPhotoCapture).toHaveBeenCalledWith(
      'file:///cache/watermarked.jpg'
    );
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'civic-pulse-reporter-identity',
      JSON.stringify({ name: 'Dian', phone: '+628123456789' })
    );

    const createdReport = onSave.mock.calls[0][0];
    expect(createdReport).toMatchObject({
      title: 'Banjir',
      category: 'flooding',
      description: 'Lubang jalan membahayakan pengendara.',
      coordinate: currentCoordinates,
      reporterName: 'Dian',
      photoUri: 'file:///documents/vault/report-created.jpg',
      locationName:
        'Jalan Malioboro\nKecamatan Gondokusuman\nKota/Kabupaten Yogyakarta\nProvinsi Daerah Istimewa Yogyakarta',
    });
    expect(
      useCivicStore.getState().reports.some(
        (report) => report.id === createdReport.id
      )
    ).toBe(true);
  });

  it('captures a coordinate/time-only watermark when reverse geocoding is offline', async () => {
    mockLookupLocationName.mockResolvedValueOnce({
      status: 'offline',
      locationName: null,
      message:
        'Offline atau layanan geocoding gagal dihubungi. Foto tetap memakai tanggal, waktu, dan koordinat.',
    });
    const onSave = jest.fn();
    await render(
      <ReportCreationModal
        visible
        theme={LIGHT_THEME}
        refreshCurrentLocation={jest.fn().mockResolvedValue(currentCoordinates)}
        onClose={jest.fn()}
        onSave={onSave}
      />
    );

    await waitFor(() =>
      expect(screen.getByTestId('take-report-photo-button')).toBeTruthy()
    );
    expect(
      screen.getByTestId('report-location-lookup-message')
    ).toHaveTextContent(/Offline/);
    await fireEvent.press(screen.getByTestId('take-report-photo-button'));
    const photo = screen.getByTestId('captured-report-photo');
    await act(async () => {
      photo.props.onLoad();
    });
    await act(async () => {
      screen.getByTestId('watermark-text').props.onLayout();
    });
    expect(screen.getByTestId('watermark-overlay')).toHaveTextContent(
      /GPS: -7\.812345, 110\.321987/
    );
    expect(screen.getByTestId('watermark-overlay')).not.toHaveTextContent(
      'OpenStreetMap'
    );

    await fireEvent.changeText(
      screen.getByTestId('report-description-input'),
      'Trotoar rusak.'
    );
    await fireEvent.changeText(screen.getByTestId('reporter-name-input'), 'Dian');
    await fireEvent.changeText(
      screen.getByTestId('reporter-phone-input'),
      '+628123456789'
    );
    await fireEvent.press(screen.getByTestId('save-report-button'));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).not.toHaveProperty('locationName');
    expect(captureRef).toHaveBeenCalledTimes(1);
  });

  it('rejects an undersized watermarked capture and lets the user retake the photo', async () => {
    const onSave = jest.fn();
    const refreshCurrentLocation = jest
      .fn<Promise<Coordinates | null>, []>()
      .mockResolvedValue(currentCoordinates);
    mockValidateWatermarkedPhotoCapture.mockImplementationOnce(() => {
      throw new Error(
        'Hasil foto ber-watermark kosong atau terlalu kecil. Ambil foto kembali.'
      );
    });

    await render(
      <ReportCreationModal
        visible
        theme={LIGHT_THEME}
        refreshCurrentLocation={refreshCurrentLocation}
        onClose={jest.fn()}
        onSave={onSave}
      />
    );

    await waitFor(() =>
      expect(screen.getByTestId('take-report-photo-button')).toBeTruthy()
    );
    await fireEvent.press(screen.getByTestId('take-report-photo-button'));
    const photo = screen.getByTestId('captured-report-photo');
    expect(captureRef).not.toHaveBeenCalled();
    await act(async () => {
      photo.props.onLoad();
    });
    expect(
      screen.getByTestId('save-report-button').props.accessibilityState.disabled
    ).toBe(true);
    await act(async () => {
      screen.getByTestId('watermark-text').props.onLayout();
    });
    await waitFor(() =>
      expect(
        screen.getByTestId('save-report-button').props.accessibilityState.disabled
      ).toBe(false)
    );

    await fireEvent.changeText(
      screen.getByTestId('report-description-input'),
      'Trotoar rusak dan berbahaya.'
    );
    await fireEvent.changeText(
      screen.getByTestId('reporter-name-input'),
      'Dian'
    );
    await fireEvent.changeText(
      screen.getByTestId('reporter-phone-input'),
      '+628123456789'
    );
    await fireEvent.press(screen.getByTestId('save-report-button'));

    expect(await screen.findByTestId('report-save-error')).toHaveTextContent(
      /terlalu kecil/
    );
    expect(screen.getByTestId('retake-report-photo-button')).toBeTruthy();
    expect(saveWatermarkedPhoto).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('retake-report-photo-button'));
    await waitFor(() =>
      expect(screen.getByTestId('take-report-photo-button')).toBeTruthy()
    );
  });

  it('shows a settings action when camera access is permanently denied', async () => {
    mockGetCameraPermission.mockResolvedValue({
      granted: false,
      canAskAgain: false,
    });

    await render(
      <ReportCreationModal
        visible
        theme={LIGHT_THEME}
        refreshCurrentLocation={jest.fn().mockResolvedValue(currentCoordinates)}
        onClose={jest.fn()}
        onSave={jest.fn()}
      />
    );

    expect(await screen.findByTestId('report-permission-error')).toBeTruthy();
    expect(screen.getByTestId('open-camera-settings-button')).toBeTruthy();
    expect(mockRequestCameraPermission).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('open-camera-settings-button'));
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('offers settings when the location permission is blocked', async () => {
    useCivicStore.setState({
      permissionState: 'blocked',
      locationError: 'Izin lokasi diblokir.',
    });
    mockGetCameraPermission.mockResolvedValue({
      granted: true,
      canAskAgain: true,
    });
    const refreshCurrentLocation = jest.fn().mockResolvedValue(null);

    await render(
      <ReportCreationModal
        visible
        theme={LIGHT_THEME}
        refreshCurrentLocation={refreshCurrentLocation}
        onClose={jest.fn()}
        onSave={jest.fn()}
      />
    );

    expect(await screen.findByTestId('report-permission-error')).toBeTruthy();
    expect(screen.getByTestId('open-location-settings-button')).toBeTruthy();
    expect(refreshCurrentLocation).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('open-location-settings-button'));
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
  });
});
