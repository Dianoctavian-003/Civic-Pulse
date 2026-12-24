import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CivicMapSection } from './CivicMapSection';
import type { CivicMapSectionProps } from './CivicMapSection';

interface CivicMapModalProps extends CivicMapSectionProps {
  visible: boolean;
  onClose: () => void;
}

export const CivicMapModal = React.memo(function CivicMapModal({
  visible,
  onClose,
  ...mapProps
}: CivicMapModalProps) {
  const { width, height } = useWindowDimensions();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      testID="civic-map-fullscreen-modal"
    >
      {visible ? (
        <SafeAreaView
          edges={['top', 'bottom']}
          style={[
            styles.container,
            {
              width,
              height,
              backgroundColor: mapProps.theme.background,
            },
          ]}
        >
          <View
            style={[
              styles.header,
              {
                backgroundColor: mapProps.theme.surface,
                borderBottomColor: mapProps.theme.border,
              },
            ]}
          >
            <Pressable
              testID="close-fullscreen-map-button"
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                { backgroundColor: mapProps.theme.surfaceMuted },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Tutup peta"
            >
              <Ionicons name="close" size={22} color={mapProps.theme.text} />
            </Pressable>
            <Text style={[styles.title, { color: mapProps.theme.text }]}>
              Peta Komunitas
            </Text>
            <View style={styles.headerSpacer} />
          </View>
          <CivicMapSection {...mapProps} />
        </SafeAreaView>
      ) : null}
    </Modal>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  title: {
    flex: 1,
    marginLeft: 12,
    fontSize: 17,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 48,
  },
  pressed: {
    opacity: 0.72,
  },
});
