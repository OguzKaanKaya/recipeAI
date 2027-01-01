import React, { useState, useCallback } from 'react';
import { StyleSheet, TextInput, View, ActivityIndicator, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInUp, Layout } from 'react-native-reanimated';
import { colors } from '../../constants/colors';
import { spacing, radius } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { shadows } from '../../constants/shadows';
import { suggestRecipes } from '../../services/aiService';
import { useFilterStore } from '../../store/filterStore';
import { useStrings } from '../../hooks/useStrings';
import { LLMResponse, Recipe } from '../../types/recipe';
import AnimatedPressable from '../shared/AnimatedPressable';
import RecipeDetailOverlay from '../recipes/RecipeDetailOverlay';
import RecipeImage from '../recipes/RecipeImage';
import ErrorMessage from './ErrorMessage';

/**
 * Yapay zeka destekli tarif arama kutusu.
 * Kullanıcının girdiği malzemelere göre aiService üzerinden öneri alır.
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
    } catch (err) {
      setError(err instanceof Error ? err.message : s.common.retryError);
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
              <RecipeImage recipe={recipe} style={styles.recipeThumb} iconSize={20} />
              <View style={styles.recipeTextGroup}>
                <Text style={styles.recipeName} numberOfLines={2}>{recipe.name}</Text>
                <Text style={styles.recipeMeta}>{s.common.minutes(recipe.prepTime)} · {recipe.calories} kcal</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.textMuted} />
            </AnimatedPressable>
          ))}
          <Text style={styles.allergyWarning}>{s.home.allergyWarning}</Text>
        </Animated.View>
      )}

      <RecipeDetailOverlay
        visible={selectedRecipe !== null}
        recipe={selectedRecipe}
        onClose={() => setSelectedRecipe(null)}
      />

      {error && <ErrorMessage message={error} />}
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
  allergyWarning: {
    marginTop: spacing.sm,
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.label,
    color: colors.textPrimary,
  },
});

export default RecipeSearchBox;
