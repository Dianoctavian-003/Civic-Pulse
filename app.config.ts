import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  return {
    ...config,
    name: config.name ?? 'Civic Pulse',
    slug: config.slug ?? 'civic-pulse',
    plugins: [...(config.plugins ?? []), 'expo-asset'],
  };
};
