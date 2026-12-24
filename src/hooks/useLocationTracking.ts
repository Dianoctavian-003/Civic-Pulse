import * as Location from 'expo-location';
import { useCallback, useEffect, useRef } from 'react';
import {
  selectIsEmergencyMode,
  selectIsTracking,
  selectTrackingConfig,
  useCivicStore,
} from '../store/useCivicStore';
import {
  Coordinates,
  LocationPermissionState,
  LocationTelemetry,
} from '../types/civic';

function mapPermissionStatus(
  response: Location.LocationPermissionResponse
): LocationPermissionState {
  if (response.granted) {
    return 'granted';
  }
  return response.canAskAgain ? 'denied' : 'blocked';
}

function toLocationTelemetry(
  position: Location.LocationObject
): LocationTelemetry {
  return {
    coords: {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    },
    accuracy: position.coords.accuracy ?? null,
    altitude: position.coords.altitude ?? null,
    speed: position.coords.speed ?? null,
    heading: position.coords.heading ?? null,
    timestamp: position.timestamp,
  };
}

/**
 * Manages adaptive foreground GPS tracking with Just-In-Time permissions,
 * explicit error handling, and guaranteed subscription cleanup on unmount or interval change.
 */
export function useLocationTracking() {
  const isTracking = useCivicStore(selectIsTracking);
  const isEmergencyMode = useCivicStore(selectIsEmergencyMode);
  const trackingConfig = useCivicStore(selectTrackingConfig);
  const setUserLocation = useCivicStore((state) => state.setUserLocation);
  const setPermissionState = useCivicStore((state) => state.setPermissionState);
  const setTrackingActive = useCivicStore((state) => state.setTrackingActive);
  const setLocationError = useCivicStore((state) => state.setLocationError);
  const exitSimulationMode = useCivicStore((state) => state.exitSimulationMode);

  const subscriptionRef = useRef<Location.LocationSubscription | null>(null);

  const cleanupSubscription = useCallback(() => {
    if (subscriptionRef.current) {
      subscriptionRef.current.remove();
      subscriptionRef.current = null;
    }
  }, []);

  const ensurePermission = useCallback(async (): Promise<boolean> => {
    try {
      if (typeof Location.hasServicesEnabledAsync === 'function') {
        const servicesEnabled = await Location.hasServicesEnabledAsync();
        if (!servicesEnabled) {
          setLocationError(
            'Layanan GPS perangkat nonaktif. Aktifkan Lokasi/GPS untuk pelacakan real-time.'
          );
          return false;
        }
      }

      const existing = await Location.getForegroundPermissionsAsync();
      if (existing.granted) {
        setPermissionState('granted');
        return true;
      }

      if (!existing.canAskAgain) {
        setPermissionState('blocked');
        setLocationError(
          'Izin lokasi diblokir. Aktifkan izin lokasi di Pengaturan perangkat.'
        );
        return false;
      }

      const requested = await Location.requestForegroundPermissionsAsync();
      const mapped = mapPermissionStatus(requested);
      setPermissionState(mapped);

      if (!requested.granted) {
        setLocationError(
          mapped === 'blocked'
            ? 'Izin lokasi diblokir. Aktifkan izin lokasi di Pengaturan perangkat.'
            : 'Izin lokasi ditolak. Aktifkan akses lokasi untuk menghitung jarak presisi.'
        );
        return false;
      }

      return true;
    } catch (error) {
      setLocationError(
        error instanceof Error
          ? error.message
          : 'Gagal memeriksa izin lokasi perangkat.'
      );
      return false;
    }
  }, [setLocationError, setPermissionState]);

  const refreshCurrentLocation = useCallback(async (): Promise<Coordinates | null> => {
    const granted = await ensurePermission();
    if (!granted) {
      return null;
    }

    try {
      const current = await Location.getCurrentPositionAsync({
        accuracy: isEmergencyMode
          ? Location.Accuracy.BestForNavigation
          : Location.Accuracy.High,
      });
      if (current?.coords) {
        const telemetry = toLocationTelemetry(current);
        setUserLocation(telemetry);
        return telemetry.coords;
      }
      return null;
    } catch (error) {
      setLocationError(
        error instanceof Error
          ? error.message
          : 'Tidak dapat memperoleh koordinat GPS saat ini.'
      );
      return null;
    }
  }, [ensurePermission, isEmergencyMode, setLocationError, setUserLocation]);

  const startTracking = useCallback(async () => {
    const granted = await ensurePermission();
    if (!granted) {
      setTrackingActive(false);
      return;
    }

    exitSimulationMode();
    setLocationError(null);
    setTrackingActive(true);
  }, [ensurePermission, exitSimulationMode, setLocationError, setTrackingActive]);

  const stopTracking = useCallback(() => {
    cleanupSubscription();
    setTrackingActive(false);
  }, [cleanupSubscription, setTrackingActive]);

  useEffect(() => {
    if (!isTracking) {
      cleanupSubscription();
      return;
    }

    let isActive = true;

    const attachWatcher = async () => {
      cleanupSubscription();
      try {
        if (typeof Location.getLastKnownPositionAsync === 'function') {
          const cached = await Location.getLastKnownPositionAsync({
            maxAge: 60_000,
          });
          if (cached?.coords && isActive) {
            setUserLocation(toLocationTelemetry(cached));
          }
        }

        const subscription = await Location.watchPositionAsync(
          {
            accuracy: isEmergencyMode
              ? Location.Accuracy.BestForNavigation
              : Location.Accuracy.High,
            distanceInterval: trackingConfig.distanceInterval,
            timeInterval: trackingConfig.timeInterval,
          },
          (position) => {
            if (isActive) {
              exitSimulationMode();
              setUserLocation(toLocationTelemetry(position));
            }
          },
          (watchError) => {
            if (isActive) {
              setLocationError(`Sensor GPS bermasalah: ${watchError}`);
            }
          }
        );

        if (!isActive) {
          subscription.remove();
          return;
        }
        subscriptionRef.current = subscription;
      } catch (error) {
        if (isActive) {
          setLocationError(
            error instanceof Error
              ? error.message
              : 'Pelacakan GPS gagal dimulai.'
          );
          setTrackingActive(false);
        }
      }
    };

    void attachWatcher();

    return () => {
      isActive = false;
      cleanupSubscription();
    };
  }, [
    cleanupSubscription,
    exitSimulationMode,
    isEmergencyMode,
    isTracking,
    setLocationError,
    setTrackingActive,
    setUserLocation,
    trackingConfig.distanceInterval,
    trackingConfig.timeInterval,
  ]);

  return {
    startTracking,
    stopTracking,
    refreshCurrentLocation,
  };
}
