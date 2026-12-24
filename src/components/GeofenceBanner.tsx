import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../theme/colors';
import { GeofenceAlert } from '../types/civic';
import { formatDistance } from '../utils/spatial';

interface GeofenceBannerProps {
  primaryAlert: GeofenceAlert | null;
  insideCount: number;
  theme: ThemeColors;
}

export const GeofenceBanner = React.memo(function GeofenceBanner({
  primaryAlert,
  insideCount,
  theme,
}: GeofenceBannerProps) {
  if (!primaryAlert) {
    return null;
  }

  const isInside = primaryAlert.isInside;

  return (
    <View
      testID="geofence-banner"
      style={[
        styles.banner,
        {
          backgroundColor: isInside ? theme.dangerBg : theme.safeBg,
          borderColor: isInside ? theme.dangerBorder : theme.safeBorder,
        },
      ]}
    >
      <Ionicons
        name={isInside ? 'warning' : 'shield-checkmark'}
        size={18}
        color={isInside ? theme.dangerText : theme.accent}
      />
      <View style={styles.textGroup}>
        <Text
          style={[
            styles.title,
            { color: isInside ? theme.dangerText : theme.safeText },
          ]}
        >
          {isInside
            ? `Peringatan Geofence (${insideCount} zona aktif): ${primaryAlert.zone.name}`
            : `Zona Terdekat: ${primaryAlert.zone.name}`}
        </Text>
        <Text
          style={[styles.subtitle, { color: theme.textSecondary }]}
          numberOfLines={2}
        >
          {isInside
            ? primaryAlert.zone.advisoryMessage
            : `Jarak ke batas zona: ${formatDistance(primaryAlert.distanceToBoundaryMeters)}`}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  textGroup: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11,
    lineHeight: 15,
  },
});
