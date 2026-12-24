import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  return {
    ...config,
    name: config.name ?? 'Civic Pulse',
    slug: config.slug ?? 'civic-pulse',
    plugins: [
      ...(config.plugins ?? []),
      [
        'expo-camera',
        {
          cameraPermission:
            'Izinkan Civic Pulse mengambil foto untuk laporan warga.',
          microphonePermission: false,
          recordAudioAndroid: false,
        },
      ],
      'expo-secure-store',
      'expo-asset',
    ],
  };
};
