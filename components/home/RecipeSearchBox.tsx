import React, { useState, useCallback } from 'react';
import { StyleSheet, TextInput, View, ActivityIndicator, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInUp, Layout } from 'react-native-reanimated';
import { colors } from '../../constants/colors';
import { spacing, radius } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { shadows } from '../../constants/shadows';
import { suggestRecipes } from '../../services/geminiService';
import { useFilterStore } from '../../store/filterStore';
import { useStrings } from '../../hooks/useStrings';
import { LLMResponse, Recipe } from '../../types/recipe';
import AnimatedPressable from '../shared/AnimatedPressable';
import RecipeImage from '../shared/RecipeImage';
import RecipeDetailOverlay from '../recipes/RecipeDetailOverlay';

/**
 * Yapay zeka destekli tarif arama kutusu.
 * Kullanıcının girdiği malzemelere göre geminiService üzerinden öneri alır.
 */
const RecipeSearchBox = React.memo(() => {
  const s = useStrings();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LLMResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const selectedFilters = useFilterStore((state) => state.selectedFilters);

  const handleSearch = useCallback(async () => {
    if (!input.trim() || loading) return;

    setLoading(true);
    setResult(null);
    setSelectedRecipe(null);
    setError(null);
    try {
      const response = await suggestRecipes(input, selectedFilters);
      setResult(response);
    } catch (err: any) {
      setError(err.message || s.common.retryError);
    } finally {
      setLoading(false);
    }
  }, [input, loading, selectedFilters, s]);

  return (
    <View style={styles.outerContainer}>
      <View style={styles.container}>
        <TextInput
          style={styles.input}
          placeholder={s.home.placeholder}
          placeholderTextColor={colors.textMuted}
          multiline
          value={input}
          onChangeText={setInput}
          accessibilityLabel={s.home.inputLabel}
          accessibilityHint={s.home.inputHint}
          accessibilityRole="search"
        />
        
        <View style={styles.actionRow}>
          {loading ? (
            <ActivityIndicator color={colors.accent} size="small" />
          ) : (
            <AnimatedPressable
              onPress={handleSearch}
              disabled={!input.trim()}
              style={styles.sendButton}
              accessibilityLabel={s.home.searchLabel}
              accessibilityHint={s.home.searchHint}
            >
              <Feather name="arrow-right" size={20} color={colors.onAccent} />
            </AnimatedPressable>
          )}
        </View>
      </View>

      {result && result.recipes.length > 0 && (
        <Animated.View
          entering={FadeInUp.springify()}
          layout={Layout.springify()}
          style={styles.resultContainer}
        >
          <Text style={styles.resultTitle}>{s.home.suggestions}</Text>
          {result.recipes.map((recipe) => (
            <AnimatedPressable
              key={recipe.id}
              onPress={() => setSelectedRecipe(recipe)}
              style={styles.recipeRow}
              accessibilityLabel={s.home.openRecipe(recipe.name)}
              accessibilityRole="button"
            >
              <RecipeImage imageUrl={recipe.imageUrl} style={styles.recipeThumb} iconSize={20} />
              <View style={styles.recipeTextGroup}>
                <Text style={styles.recipeName} numberOfLines={2}>{recipe.name}</Text>
                <Text style={styles.recipeMeta}>{s.common.minutes(recipe.prepTime)} · {recipe.calories} kcal</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.textMuted} />
            </AnimatedPressable>
          ))}
        </Animated.View>
      )}

      <RecipeDetailOverlay
        visible={selectedRecipe !== null}
        recipe={selectedRecipe}
        onClose={() => setSelectedRecipe(null)}
      />

      {error && (
        <Animated.View
          entering={FadeInUp.springify()}
          layout={Layout.springify()}
          style={[styles.resultContainer, styles.errorContainer]}
        >
          <Text style={styles.errorText}>{error}</Text>
        </Animated.View>
      )}
    </View>
  );
});

RecipeSearchBox.displayName = 'RecipeSearchBox';

const styles = StyleSheet.create({
  outerContainer: {
    paddingHorizontal: spacing.xxl,
    marginBottom: spacing.xl,
  },
  container: {
    borderRadius: radius.lg,
    padding: spacing.md,
    backgroundColor: colors.cardBg,
    minHeight: 100,
    ...shadows.soft,
  },
  input: {
    flex: 1,
    fontFamily: typography.bodyFont,
    fontSize: typography.body,
    color: colors.textPrimary,
    textAlignVertical: 'top',
    paddingTop: spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  sendButton: {
    backgroundColor: colors.accent,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.soft,
  },
  resultContainer: {
    marginTop: spacing.md,
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    ...shadows.medium,
  },
  resultTitle: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.bodySmall,
    color: colors.accent,
    marginBottom: spacing.xs,
  },
  recipeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  recipeThumb: {
    width: 46,
    height: 46,
    borderRadius: 14,
  },
  recipeTextGroup: {
    flex: 1,
  },
  recipeName: {
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.bodySmall,
    color: colors.textPrimary,
  },
  recipeMeta: {
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    color: colors.textMuted,
  },
  errorContainer: {
    borderColor: colors.errorBorder,
    backgroundColor: colors.errorBg,
  },
  errorText: {
    fontFamily: typography.bodyFont,
    fontSize: typography.caption,
    color: colors.errorText,
    lineHeight: typography.caption * 1.4,
  },
});

export default RecipeSearchBox;
