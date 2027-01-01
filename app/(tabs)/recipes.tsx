import React, { useState, useCallback, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, LayoutRectangle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { Recipe } from '../../types/recipe';
import { useStrings } from '../../hooks/useStrings';
import { useFavorites } from '../../hooks/useFavorites';
import {
  getPopularRecipes,
  getRecipesByIds,
  getRandomRecipes,
  getQuickRecipes,
} from '../../services/db/recipeRepository';
import WidgetCard from '../../components/recipes/WidgetCard';
import ExpandedOverlay from '../../components/recipes/ExpandedOverlay';

type WidgetKey = 'popular' | 'favorites' | 'forYou' | 'quick';

export default function RecipesScreen() {
  const s = useStrings();
  const { favorites, savedAiRecipes } = useFavorites();

  const [widgetRecipes, setWidgetRecipes] = useState<Record<WidgetKey, Recipe[]>>({
    popular: [],
    favorites: [],
    forYou: [],
    quick: [],
  });

  useEffect(() => {
    getPopularRecipes(20).then(popular =>
      setWidgetRecipes(prev => ({ ...prev, popular }))
    );
    getRandomRecipes(5).then(random =>
      setWidgetRecipes(prev => ({ ...prev, forYou: random }))
    );
    getQuickRecipes(20, 20).then(quick =>
      setWidgetRecipes(prev => ({ ...prev, quick }))
    );
  }, []);

  useEffect(() => {
    getRecipesByIds(favorites).then(dbFavs =>
      setWidgetRecipes(prev => ({ ...prev, favorites: [...dbFavs, ...savedAiRecipes] }))
    );
  }, [favorites, savedAiRecipes]);

  const [expandedWidget, setExpandedWidget] = useState<{
    key: WidgetKey;
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    layout: LayoutRectangle;
    recipes: Recipe[];
  } | null>(null);

  // Keep the open overlay in sync when its recipe list changes (e.g. unfavoriting)
  useEffect(() => {
    setExpandedWidget(prev => {
      if (!prev) return null;
      const updated = widgetRecipes[prev.key];
      return updated ? { ...prev, recipes: updated } : prev;
    });
  }, [widgetRecipes]);

  const handleExpand = useCallback(
    (
      key: WidgetKey,
      icon: keyof typeof MaterialCommunityIcons.glyphMap,
      layout: LayoutRectangle,
      recipes: Recipe[],
    ) => {
      setExpandedWidget({ key, icon, layout, recipes });
    },
    []
  );

  const handleClose = useCallback(() => {
    setExpandedWidget(null);
  }, []);

  return (
    <SafeAreaView
      style={styles.safeArea}
      accessibilityRole="none"
      accessibilityLabel={s.recipes.title}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={styles.headerTitle}
          accessibilityRole="header"
          accessibilityLabel={s.recipes.title}
        >
          {s.recipes.title}
        </Text>

        <View style={styles.row}>
          <WidgetCard
            title={s.recipes.popular}
            icon="fire"
            recipes={widgetRecipes.popular}
            accessibilityLabel={s.recipes.openList(s.recipes.popular)}
            onExpand={(layout, recipes) => handleExpand('popular', 'fire', layout, recipes ?? [])}
          />
          <WidgetCard
            title={s.recipes.favorites}
            icon="heart"
            recipes={widgetRecipes.favorites}
            accessibilityLabel={s.recipes.openList(s.recipes.favorites)}
            onExpand={(layout, recipes) => handleExpand('favorites', 'heart', layout, recipes ?? [])}
          />
        </View>

        <WidgetCard
          title={s.recipes.forYou}
          icon="star"
          variant="large"
          recipes={widgetRecipes.forYou}
          style={styles.largeWidget}
          accessibilityLabel={s.recipes.openList(s.recipes.forYou)}
          onExpand={(layout, recipes) => handleExpand('forYou', 'star', layout, recipes ?? [])}
        />

        <WidgetCard
          title={s.recipes.quick}
          icon="timer-outline"
          variant="large"
          recipes={widgetRecipes.quick}
          style={styles.largeWidget}
          accessibilityLabel={s.recipes.openList(s.recipes.quick)}
          onExpand={(layout, recipes) => handleExpand('quick', 'timer-outline', layout, recipes ?? [])}
        />
      </ScrollView>

      {expandedWidget && (
        <ExpandedOverlay
          visible={!!expandedWidget}
          onClose={handleClose}
          title={s.recipes[expandedWidget.key]}
          icon={expandedWidget.icon}
          recipes={expandedWidget.recipes}
          initialLayout={expandedWidget.layout}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.xxl,
    paddingBottom: 100,
  },
  headerTitle: {
    fontFamily: typography.displayFont,
    fontSize: typography.heading1,
    color: colors.textPrimary,
    marginBottom: spacing.xxl,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  largeWidget: {
    marginBottom: spacing.md,
  },
});
