import React, { useState, useCallback, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, LayoutRectangle, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { spacing, radius } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { Recipe } from '../../types/recipe';
import { useFavorites } from '../../hooks/useFavorites';
import {
  getPopularRecipes,
  getRecipesByIds,
  getRandomRecipes,
  getQuickRecipes,
} from '../../services/db/recipeRepository';
import WidgetCard from '../../components/recipes/WidgetCard';
import ExpandedOverlay from '../../components/recipes/ExpandedOverlay';

const LOAD_ERROR = 'Tarifler yüklenemedi. Lütfen tekrar deneyin.';

export default function RecipesScreen() {
  const { favorites, savedAiRecipes } = useFavorites();

  const [widgetRecipes, setWidgetRecipes] = useState<Record<string, Recipe[]>>({
    'Popüler': [],
    'Favoriler': [],
    'Sana Özel': [],
    'Hızlı Tarifler': [],
  });

  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const handleRetry = useCallback(() => {
    setLoadFailed(false);
    setAttempt(prev => prev + 1);
  }, []);

  useEffect(() => {
    const handleError = (err: unknown) => {
      console.error('[recipes] Lists could not be loaded:', err);
      setLoadFailed(true);
    };
    getPopularRecipes(20).then(popular =>
      setWidgetRecipes(prev => ({ ...prev, 'Popüler': popular }))
    ).catch(handleError);
    getRandomRecipes(5).then(random =>
      setWidgetRecipes(prev => ({ ...prev, 'Sana Özel': random }))
    ).catch(handleError);
    getQuickRecipes(20, 20).then(quick =>
      setWidgetRecipes(prev => ({ ...prev, 'Hızlı Tarifler': quick }))
    ).catch(handleError);
  }, [attempt]);

  useEffect(() => {
    getRecipesByIds(favorites).then(dbFavs =>
      setWidgetRecipes(prev => ({ ...prev, 'Favoriler': [...dbFavs, ...savedAiRecipes] }))
    ).catch((err: unknown) => {
      console.error('[recipes] Favorites could not be loaded:', err);
      setLoadFailed(true);
      // AI recipes don't need the database, so they stay visible.
      setWidgetRecipes(prev => ({ ...prev, 'Favoriler': savedAiRecipes }));
    });
  }, [favorites, savedAiRecipes, attempt]);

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

        {loadFailed && (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{LOAD_ERROR}</Text>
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
