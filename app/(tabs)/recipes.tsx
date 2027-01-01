import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View, ScrollView, LayoutRectangle, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { spacing, radius } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { Recipe } from '../../types/recipe';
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

const LOAD_ERROR = 'Tarifler yüklenemedi. Lütfen tekrar deneyin.';
const PROBLEM_TEXT: Record<ConnectionProblem, string> = {
  offline: 'Çevrimdışısın, kayıtlı tarifler gösteriliyor.',
  server: 'Sunucuya ulaşılamıyor, kayıtlı tarifler gösteriliyor.',
};

export default function RecipesScreen() {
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

  const widgetRecipes = useMemo<Record<string, Recipe[]>>(() => ({
    'Popüler': popular.recipes,
    'Favoriler': favoriteRecipes,
    'Sana Özel': randomRecipes,
    'Hızlı Tarifler': quick.recipes,
  }), [popular.recipes, favoriteRecipes, randomRecipes, quick.recipes]);

  const widgetLoading: Record<string, boolean> = {
    'Popüler': popular.loading,
    'Favoriler': favoritesLoading,
    'Sana Özel': randomLoading,
    'Hızlı Tarifler': quick.loading,
  };
  const widgetLoadNext: Record<string, (() => void) | undefined> = {
    'Popüler': popular.loadNext,
    'Hızlı Tarifler': quick.loadNext,
  };

  const [expandedWidget, setExpandedWidget] = useState<{
    title: string;
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    layout: LayoutRectangle;
    recipes: Recipe[];
  } | null>(null);

  // Keep the open overlay in sync when its recipe list changes (e.g. unfavoriting)
  useEffect(() => {
    setExpandedWidget(prev => {
      if (!prev) return null;
      const updated = widgetRecipes[prev.title];
      return updated ? { ...prev, recipes: updated } : prev;
    });
  }, [widgetRecipes]);

  const handleExpand = useCallback(
    (
      title: string,
      icon: keyof typeof MaterialCommunityIcons.glyphMap,
      layout: LayoutRectangle,
      recipes: Recipe[],
    ) => {
      setExpandedWidget({ title, icon, layout, recipes });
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
      accessibilityLabel="Tarifler ekranı"
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={styles.headerTitle}
          accessibilityRole="header"
          accessibilityLabel="Tarifler"
        >
          Tarifler
        </Text>

        {(loadFailed || problem) && (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>
              {loadFailed || !problem ? LOAD_ERROR : PROBLEM_TEXT[problem]}
            </Text>
            <Pressable
              onPress={handleRetry}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Tarifleri tekrar yükle"
            >
              <Text style={styles.retryText}>Tekrar dene</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.row}>
          <WidgetCard
            title="Popüler"
            icon="fire"
            recipes={widgetRecipes['Popüler']}
            accessibilityLabel="Popüler tarifler"
            onExpand={(layout, recipes) => handleExpand('Popüler', 'fire', layout, recipes ?? [])}
          />
          <WidgetCard
            title="Favoriler"
            icon="heart"
            recipes={widgetRecipes['Favoriler']}
            accessibilityLabel="Favori tarifler"
            onExpand={(layout, recipes) => handleExpand('Favoriler', 'heart', layout, recipes ?? [])}
          />
        </View>

        <WidgetCard
          title="Sana Özel"
          icon="star"
          variant="large"
          recipes={widgetRecipes['Sana Özel']}
          style={styles.largeWidget}
          accessibilityLabel="Sana özel tarifler"
          onExpand={(layout, recipes) => handleExpand('Sana Özel', 'star', layout, recipes ?? [])}
        />

        <WidgetCard
          title="Hızlı Tarifler"
          icon="timer-outline"
          variant="large"
          recipes={widgetRecipes['Hızlı Tarifler']}
          style={styles.largeWidget}
          accessibilityLabel="Hızlı hazırlanan tarifler"
          onExpand={(layout, recipes) => handleExpand('Hızlı Tarifler', 'timer-outline', layout, recipes ?? [])}
        />
      </ScrollView>

      {expandedWidget && (
        <ExpandedOverlay
          visible={!!expandedWidget}
          onClose={handleClose}
          title={expandedWidget.title}
          icon={expandedWidget.icon}
          recipes={expandedWidget.recipes}
          errorMessage={
            loadFailed && (expandedWidget.title !== 'Favoriler' || favorites.length > 0)
              ? LOAD_ERROR
              : undefined
          }
          loading={widgetLoading[expandedWidget.title]}
          onEndReached={widgetLoadNext[expandedWidget.title]}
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
