import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { of, Subject } from 'rxjs';
import { ThemeColors } from '../theme/colors';
import { ReportCategory } from '../types/civic';
import { createSearchPipeline } from '../utils/searchPipeline';

interface CategoryFilterBarProps {
  activeCategory: ReportCategory | 'all';
  searchValue: string;
  onSelectCategory: (category: ReportCategory | 'all') => void;
  onSearchTextChange: (query: string) => void;
  onSearchQueryChange: (query: string) => void;
  theme: ThemeColors;
}

const CATEGORY_OPTIONS: {
  key: ReportCategory | 'all';
  label: string;
}[] = [
  { key: 'all', label: 'Semua' },
  { key: 'flooding', label: 'Banjir' },
  { key: 'road_damage', label: 'Jalan Rusak' },
  { key: 'broken_bridge', label: 'Jembatan' },
  { key: 'fallen_tree', label: 'Pohon Tumbang' },
  { key: 'drainage_clog', label: 'Drainase' },
  { key: 'streetlight_out', label: 'Lampu PJU' },
];

export const CategoryFilterBar = React.memo(function CategoryFilterBar({
  activeCategory,
  searchValue,
  onSelectCategory,
  onSearchTextChange,
  onSearchQueryChange,
  theme,
}: CategoryFilterBarProps) {
  const searchSubjectRef = useRef<Subject<string> | null>(null);

  if (!searchSubjectRef.current) {
    searchSubjectRef.current = new Subject<string>();
  }

  useEffect(() => {
    const subject = searchSubjectRef.current;
    if (!subject) {
      return;
    }

    const subscription = createSearchPipeline(
      subject,
      (query) => of(query),
      (previous, current) => previous === current
    ).subscribe(onSearchQueryChange);

    return () => {
      subscription.unsubscribe();
    };
  }, [onSearchQueryChange]);

  const handleChangeText = useCallback((text: string) => {
    onSearchTextChange(text);
    searchSubjectRef.current?.next(text);
  }, [onSearchTextChange]);

  const handleClearSearch = useCallback(() => {
    handleChangeText('');
  }, [handleChangeText]);

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.searchBox,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        <Ionicons name="search" size={16} color={theme.textMuted} />
        <TextInput
          testID="report-search-input"
          value={searchValue}
          onChangeText={handleChangeText}
          placeholder="Cari laporan atau lokasi..."
          placeholderTextColor={theme.textMuted}
          style={[styles.searchInput, { color: theme.text }]}
          returnKeyType="search"
          accessibilityLabel="Cari laporan atau lokasi"
        />
        {searchValue.length > 0 ? (
          <Pressable
            testID="clear-search-button"
            onPress={handleClearSearch}
            style={({ pressed }) => [
              styles.clearButton,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Hapus pencarian"
            accessibilityState={{ disabled: false }}
          >
            <Ionicons name="close-circle" size={18} color={theme.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsContainer}
      >
        {CATEGORY_OPTIONS.map((item) => {
          const isActive = item.key === activeCategory;
          return (
            <Pressable
              key={item.key}
              testID={`category-chip-${item.key}`}
              onPress={() => onSelectCategory(item.key)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: isActive ? theme.accent : theme.surface,
                  borderColor: isActive ? theme.accent : theme.border,
                },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Filter kategori ${item.label}`}
              accessibilityState={{ selected: isActive }}
            >
              <Text
                style={[
                  styles.chipLabel,
                  {
                    color: isActive
                      ? theme.mode === 'dark'
                        ? theme.background
                        : theme.activeGreenText
                      : theme.textSecondary,
                  },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 10,
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 8,
  },
  clearButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
  },
  chipLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },
});
