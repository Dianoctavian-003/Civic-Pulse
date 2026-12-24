import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleMapsAndroidApiKey =
    process.env.GOOGLE_MAPS_ANDROID_API_KEY ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    '';

  const basePlugins = config.plugins ?? [];
  const plugins = googleMapsAndroidApiKey
    ? [
        ...basePlugins,
        [
          'react-native-maps',
          {
            androidGoogleMapsApiKey: googleMapsAndroidApiKey,
          },
        ] as [string, { androidGoogleMapsApiKey: string }],
      ]
    : basePlugins;

  return {
    ...config,
    name: config.name ?? 'Civic Pulse',
    slug: config.slug ?? 'civic-pulse',
    android: {
      ...config.android,
      ...(googleMapsAndroidApiKey
        ? {
            config: {
              ...config.android?.config,
              googleMaps: {
                apiKey: googleMapsAndroidApiKey,
              },
            },
          }
        : {}),
    },
    extra: {
      ...config.extra,
      hasGoogleMapsApiKey: Boolean(googleMapsAndroidApiKey),
    },
    plugins,
  };
};
