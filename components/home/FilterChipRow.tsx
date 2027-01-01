import React, { useCallback } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { spacing } from '../../constants/spacing';
import FilterChip from './FilterChip';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStrings } from '../../hooks/useStrings';
import { FILTER_IDS, FilterId } from '../../types/settings';
import { useFilterStore } from '../../store/filterStore';

const ICONS: Record<FilterId, keyof typeof MaterialCommunityIcons.glyphMap> = {
  quick: 'lightning-bolt-outline',
  glutenFree: 'barley-off',
  vegan: 'leaf',
  highProtein: 'arm-flex-outline',
  vegetarian: 'sprout-outline',
  lowCalorie: 'trending-down',
  onePot: 'pot-steam-outline',
  dessert: 'cupcake',
};

/**
 * Yatay kaydırılabilir filtre chip satırı.
 * Çoklu seçimi destekler.
 */
const FilterChipRow = React.memo(() => {
  const s = useStrings();
  const selectedFilters = useFilterStore((state) => state.selectedFilters);
  const toggleFilter = useFilterStore((state) => state.toggleFilter);

  const handlePress = useCallback((id: FilterId) => {
    toggleFilter(id);
  }, [toggleFilter]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {FILTER_IDS.map((id) => (
        <FilterChip
          key={id}
          id={id}
          label={s.filters[id]}
          icon={ICONS[id]}
          selected={selectedFilters.includes(id)}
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
