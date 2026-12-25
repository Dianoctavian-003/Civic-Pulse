import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { LocalNotification } from '../types/civic';
import type { ThemeColors } from '../theme/colors';

interface LocalNotificationModalProps {
  visible: boolean;
  notifications: LocalNotification[];
  theme: ThemeColors;
  onClose: () => void;
}

function formatCreatedAt(timestamp: string): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) {
    return 'Waktu tidak tersedia';
  }
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const LocalNotificationModal = React.memo(
  function LocalNotificationModal({
    visible,
    notifications,
    theme,
    onClose,
  }: LocalNotificationModalProps) {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={onClose}
        testID="local-notifications-modal"
      >
        <SafeAreaView
          edges={['top', 'bottom']}
          style={[styles.container, { backgroundColor: theme.background }]}
        >
          <View
            style={[
              styles.header,
              { backgroundColor: theme.surface, borderBottomColor: theme.border },
            ]}
          >
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: theme.text }]}>
                Peringatan lokal
              </Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Disimpan di perangkat ini
              </Text>
            </View>
            <Pressable
              testID="close-local-notifications"
              onPress={onClose}
              style={[
                styles.closeButton,
                { backgroundColor: theme.surfaceMuted },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Tutup peringatan lokal"
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          >
            {notifications.length > 0 ? (
              notifications.map((notification) => (
                <LocalNotificationCard
                  key={notification.id}
                  notification={notification}
                  theme={theme}
                />
              ))
            ) : (
              <View
                testID="empty-local-notifications"
                style={[
                  styles.emptyCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Ionicons
                  name="notifications-off-outline"
                  size={28}
                  color={theme.textMuted}
                />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  Belum ada peringatan
                </Text>
                <Text style={[styles.emptyBody, { color: theme.textMuted }]}>
                  Laporan tersimpan dan perubahan zona geofence akan muncul di
                  sini.
                </Text>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    );
  }
);

interface LocalNotificationCardProps {
  notification: LocalNotification;
  theme: ThemeColors;
}

const LocalNotificationCard = React.memo(function LocalNotificationCard({
  notification,
  theme,
}: LocalNotificationCardProps) {
  const icon =
    notification.kind === 'report_saved'
      ? 'checkmark-circle-outline'
      : notification.kind === 'geofence_entered'
        ? 'enter-outline'
        : 'exit-outline';

  return (
    <View
      testID={`local-notification-${notification.kind}`}
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
      accessibilityRole="text"
    >
      <View style={[styles.iconWrap, { backgroundColor: theme.accentSoft }]}>
        <Ionicons name={icon} size={20} color={theme.accentText} />
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardHeading}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            {notification.title}
          </Text>
          <Text style={[styles.time, { color: theme.textMuted }]}>
            {formatCreatedAt(notification.createdAt)}
          </Text>
        </View>
        <Text style={[styles.message, { color: theme.textSecondary }]}>
          {notification.message}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: {
    gap: 3,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
  },
  closeButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  list: {
    padding: 16,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    padding: 13,
    borderWidth: 1,
    borderRadius: 16,
    gap: 11,
  },
  iconWrap: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  cardBody: {
    flex: 1,
    gap: 6,
  },
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  time: {
    fontSize: 10,
  },
  message: {
    fontSize: 12,
    lineHeight: 17,
  },
  emptyCard: {
    minHeight: 200,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    borderWidth: 1,
    borderRadius: 18,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
});
