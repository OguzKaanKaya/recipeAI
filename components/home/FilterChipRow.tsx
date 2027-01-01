import React, { useCallback } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { spacing } from '../../constants/spacing';
import FilterChip from './FilterChip';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFilterStore } from '../../store/filterStore';

const CHIPS: { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { label: "15 dk'da hazır", icon: 'lightning-bolt-outline' },
  { label: 'Glutensiz', icon: 'barley-off' },
  { label: 'Vegan', icon: 'leaf' },
  { label: 'Yüksek protein', icon: 'arm-flex-outline' },
  { label: 'Vejetaryen', icon: 'sprout-outline' },
  { label: 'Düşük kalori', icon: 'trending-down' },
  { label: 'Tek tencere', icon: 'pot-steam-outline' },
  { label: 'Tatlı', icon: 'cupcake' },
];

/**
 * Yatay kaydırılabilir filtre chip satırı.
 * Çoklu seçimi destekler.
 */
const FilterChipRow = React.memo(() => {
  const selectedFilters = useFilterStore((state) => state.selectedFilters);
  const toggleFilter = useFilterStore((state) => state.toggleFilter);

  const handlePress = useCallback((label: string) => {
    toggleFilter(label);
  }, [toggleFilter]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {CHIPS.map(({ label, icon }) => (
        <FilterChip
          key={label}
          label={label}
          icon={icon}
          selected={selectedFilters.includes(label)}
          onPress={handlePress}
        />
      ))}
    </ScrollView>
  );
});

FilterChipRow.displayName = 'FilterChipRow';

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
  },
});

export default FilterChipRow;
