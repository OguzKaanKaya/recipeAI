import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View, ScrollView, LayoutRectangle, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { spacing, radius } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { Recipe } from '../../types/recipe';
import { useStrings } from '../../hooks/useStrings';
import { useFavorites } from '../../hooks/useFavorites';
import { usePagedRecipes } from '../../hooks/usePagedRecipes';
import {
  getPopularRecipes,
  getRecipesByIds,
  getRandomRecipes,
  getQuickRecipes,
  retryConnection,
  RecipeResult,
} from '../../services/recipeService';
import { ConnectionProblem } from '../../services/apiClient';
import WidgetCard from '../../components/recipes/WidgetCard';
import ExpandedOverlay from '../../components/recipes/ExpandedOverlay';

type WidgetKey = 'popular' | 'favorites' | 'forYou' | 'quick';

export default function RecipesScreen() {
  const s = useStrings();
  const { favorites, savedAiRecipes } = useFavorites();

  const [randomRecipes, setRandomRecipes] = useState<Recipe[]>([]);
  const [randomLoading, setRandomLoading] = useState(true);
  const [favoriteRecipes, setFavoriteRecipes] = useState<Recipe[]>([]);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  // Favorites loaded so far, so that a tap on a heart doesn't load all of them again.
  const loadedFavorites = useRef(new Map<string, Recipe>());

  const [loadFailed, setLoadFailed] = useState(false);
  const [problem, setProblem] = useState<ConnectionProblem | null>(null);
  const [attempt, setAttempt] = useState(0);

  const handleRetry = useCallback(() => {
    retryConnection();
    loadedFavorites.current.clear();
    setLoadFailed(false);
    setAttempt(prev => prev + 1);
  }, []);

  const handleLoaded = useCallback((result: RecipeResult) => setProblem(result.problem), []);
  const handleError = useCallback((err: unknown) => {
    console.error('[recipes] Recipes could not be loaded:', err);
    setLoadFailed(true);
  }, []);

  const popular = usePagedRecipes({
    loadPage: getPopularRecipes,
    attempt,
    onLoaded: handleLoaded,
    onError: handleError,
  });
  const quick = usePagedRecipes({
    loadPage: getQuickRecipes,
    attempt,
    onLoaded: handleLoaded,
    onError: handleError,
  });

  useEffect(() => {
    setRandomLoading(true);
    getRandomRecipes(5)
      .then(result => {
        setRandomRecipes(result.items);
        handleLoaded(result);
      })
      .catch(handleError)
      .finally(() => setRandomLoading(false));
  }, [attempt, handleLoaded, handleError]);

  useEffect(() => {
    const loaded = loadedFavorites.current;
    // AI recipes don't need the server or the database, so they are always visible.
    const show = () => setFavoriteRecipes([
      ...favorites.flatMap(id => loaded.get(id) ?? []),
      ...savedAiRecipes,
    ]);

    const missing = favorites.filter(id => !loaded.has(id));
    if (missing.length === 0) {
      setFavoritesLoading(false);
      show();
      return;
    }
    // An older, slower answer must not replace a newer one.
    let outdated = false;
    setFavoritesLoading(true);
    getRecipesByIds(missing)
      .then(result => {
        if (outdated) return;
        result.items.forEach(r => loaded.set(r.id, r));
        handleLoaded(result);
      })
      .catch((err: unknown) => {
        if (!outdated) handleError(err);
      })
      .finally(() => {
        if (outdated) return;
        setFavoritesLoading(false);
        show();
      });
    return () => {
      outdated = true;
    };
  }, [favorites, savedAiRecipes, attempt, handleLoaded, handleError]);

  const widgetRecipes = useMemo<Record<WidgetKey, Recipe[]>>(() => ({
    popular: popular.recipes,
    favorites: favoriteRecipes,
    forYou: randomRecipes,
    quick: quick.recipes,
  }), [popular.recipes, favoriteRecipes, randomRecipes, quick.recipes]);

  const widgetLoading: Record<WidgetKey, boolean> = {
    popular: popular.loading,
    favorites: favoritesLoading,
    forYou: randomLoading,
    quick: quick.loading,
  };
  const widgetLoadNext: Partial<Record<WidgetKey, () => void>> = {
    popular: popular.loadNext,
    quick: quick.loadNext,
  };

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
      return { ...prev, recipes: widgetRecipes[prev.key] };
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

        {(loadFailed || problem) && (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>
              {loadFailed || !problem ? s.recipes.loadError : s.recipes.problems[problem]}
            </Text>
            <Pressable
              onPress={handleRetry}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={s.recipes.retryLabel}
            >
              <Text style={styles.retryText}>{s.recipes.retry}</Text>
            </Pressable>
          </View>
        )}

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
          errorMessage={
            loadFailed && (expandedWidget.key !== 'favorites' || favorites.length > 0)
              ? s.recipes.loadError
              : undefined
          }
          loading={widgetLoading[expandedWidget.key]}
          onEndReached={widgetLoadNext[expandedWidget.key]}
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
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.cardBg,
  },
  errorText: {
    flex: 1,
    fontFamily: typography.bodyFont,
    fontSize: typography.caption,
    color: colors.textPrimary,
  },
  retryText: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.caption,
    color: colors.accent,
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
