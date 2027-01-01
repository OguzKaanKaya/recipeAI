import React, { useEffect, useCallback, useLayoutEffect } from 'react';
import {
  StyleSheet,
  View,
  Modal,
  Text,
  Dimensions,
  Pressable,
  ScrollView,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  runOnJS,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { PanGestureHandler, PanGestureHandlerGestureEvent } from 'react-native-gesture-handler';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../constants/colors';
import { spacing, radius } from '../../constants/spacing';
import { shadows } from '../../constants/shadows';
import { typography } from '../../constants/typography';
import { Recipe } from '../../types/recipe';
import { useFavorites } from '../../hooks/useFavorites';
import { useStrings } from '../../hooks/useStrings';
import RecipeImage from './RecipeImage';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const HERO_HEIGHT = Math.min(340, SCREEN_HEIGHT * 0.38);
const SPRING_CONFIG = { mass: 0.7, damping: 18, stiffness: 180 };

interface Props {
  visible: boolean;
  onClose: () => void;
  recipe: Recipe | null;
}

interface StaggeredItemProps {
  children: React.ReactNode;
  index: number;
  baseDelay?: number;
}

const StaggeredItem = React.memo(({ children, index, baseDelay = 150 }: StaggeredItemProps) => {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(20);
  const staggerDelay = baseDelay + index * 50;

  useEffect(() => {
    opacity.value = withDelay(staggerDelay, withTiming(1, { duration: 250, easing: Easing.out(Easing.quad) }));
    translateY.value = withDelay(staggerDelay, withTiming(0, { duration: 250, easing: Easing.out(Easing.quad) }));
  }, [staggerDelay, opacity, translateY]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={style}>{children}</Animated.View>;
});

StaggeredItem.displayName = 'StaggeredItem';

const HeartButton = React.memo(({ recipe }: { recipe: Recipe }) => {
  const s = useStrings();
  const { isSaved, toggleRecipe } = useFavorites();
  const saved = isSaved(recipe.id);

  const scale = useSharedValue(1);
  const fillOpacity = useSharedValue(saved ? 1 : 0);

  useEffect(() => {
    fillOpacity.value = withTiming(saved ? 1 : 0, { duration: 250 });
  }, [saved, fillOpacity]);

  const handlePress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleRecipe(recipe);
    scale.value = withSpring(1.4, { mass: 0.3, damping: 8 }, () => {
      scale.value = withSpring(1.0);
    });
  }, [recipe, toggleRecipe, scale]);

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const filledStyle = useAnimatedStyle(() => ({ opacity: fillOpacity.value }));
  const emptyStyle = useAnimatedStyle(() => ({ opacity: 1 - fillOpacity.value }));

  return (
    <Pressable
      onPress={handlePress}
      style={styles.roundButton}
      accessibilityRole="button"
      accessibilityLabel={saved ? s.common.removeFavorite : s.common.addFavorite}
      accessibilityState={{ selected: saved }}
      hitSlop={8}
    >
      <Animated.View style={scaleStyle}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.heartIcon, emptyStyle]}>
          <Ionicons name="heart-outline" size={22} color={colors.favoriteInactive} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.heartIcon, filledStyle]}>
          <Ionicons name="heart" size={22} color={colors.favoriteActive} />
        </Animated.View>
        <Ionicons name="heart-outline" size={22} style={styles.hidden} />
      </Animated.View>
    </Pressable>
  );
});

HeartButton.displayName = 'HeartButton';

const RecipeDetailOverlay = React.memo(({ visible, onClose, recipe }: Props) => {
  const s = useStrings();
  const insets = useSafeAreaInsets();
  const backdropOpacity = useSharedValue(0);
  const contentTranslateY = useSharedValue(60);
  const contentOpacity = useSharedValue(0);
  const panTranslateY = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      backdropOpacity.value = withTiming(1, { duration: 300, easing: Easing.out(Easing.quad) });
      contentTranslateY.value = withDelay(50, withSpring(0, SPRING_CONFIG));
      contentOpacity.value = withDelay(50, withTiming(1, { duration: 250 }));
      panTranslateY.value = 0;
    } else {
      backdropOpacity.value = withTiming(0, { duration: 200 });
      contentOpacity.value = withTiming(0, { duration: 200 });
      contentTranslateY.value = withTiming(60, { duration: 200 });
    }
  }, [visible, backdropOpacity, contentTranslateY, contentOpacity, panTranslateY]);

  const handleClose = useCallback(() => {
    backdropOpacity.value = withTiming(0, { duration: 200 });
    contentTranslateY.value = withTiming(60, { duration: 200 });
    contentOpacity.value = withTiming(0, { duration: 200 }, (finished) => {
      if (finished) runOnJS(onClose)();
    });
  }, [onClose, backdropOpacity, contentTranslateY, contentOpacity]);

  const onGestureEvent = useCallback((event: PanGestureHandlerGestureEvent) => {
    if (event.nativeEvent.translationY > 0) {
      panTranslateY.value = event.nativeEvent.translationY;
    }
  }, [panTranslateY]);

  const onGestureEnd = useCallback((event: PanGestureHandlerGestureEvent) => {
    const { translationY, velocityY } = event.nativeEvent;
    if (translationY > 100 || velocityY > 500) {
      runOnJS(handleClose)();
    } else {
      panTranslateY.value = withSpring(0, SPRING_CONFIG);
    }
  }, [handleClose, panTranslateY]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const containerStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [
      { translateY: contentTranslateY.value + panTranslateY.value },
      { scale: interpolate(contentOpacity.value, [0, 1], [0.95, 1], 'clamp') },
    ],
  }));

  // White status bar icons over the photo. On Android the Modal copies the icon color of the app
  // when it opens, so the color has to be set in a layout effect, before that happens.
  // The <StatusBar> component would also turn off edge-to-edge in Expo Go and leave a white strip
  // at the bottom of the app.
  useLayoutEffect(() => {
    if (!visible) return;
    StatusBar.setStyle('light');
    return () => StatusBar.setStyle('dark');
  }, [visible]);

  if (!recipe) return null;

  const ingredientCount = recipe.ingredients.length;
  const macros = [
    { label: 'kcal', value: `${Math.round(recipe.calories)}` },
    { label: s.nutrients.protein, value: `${Math.round(recipe.protein)} g` },
    { label: s.nutrients.carbsShort, value: `${Math.round(recipe.carbs)} g` },
    { label: s.nutrients.fat, value: `${Math.round(recipe.fat)} g` },
  ];

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={handleClose}
      statusBarTranslucent
      accessibilityViewIsModal
      accessibilityLabel={s.detail.label(recipe.name)}
    >
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel={s.common.closeBackdrop}
        />
      </Animated.View>

      <View style={styles.centerContainer} pointerEvents="box-none">
        <PanGestureHandler
          onGestureEvent={onGestureEvent}
          onHandlerStateChange={(e) =>
            e.nativeEvent.state === 5 && onGestureEnd(e as PanGestureHandlerGestureEvent)
          }
        >
          <Animated.View style={[styles.cardContainer, containerStyle]}>
            <View>
              <RecipeImage
                recipe={recipe}
                style={styles.hero}
                iconSize={72}
                accessibilityLabel={s.detail.photo(recipe.name)}
              />
              <LinearGradient
                colors={[colors.photoShadeTop, 'transparent']}
                locations={[0, 0.5]}
                style={StyleSheet.absoluteFill}
              />
            </View>

            <View style={[styles.heroActions, { top: insets.top + spacing.sm }]}>
              <Pressable
                onPress={handleClose}
                style={styles.roundButton}
                accessibilityRole="button"
                accessibilityLabel={s.detail.close(recipe.name)}
                hitSlop={8}
              >
                <MaterialCommunityIcons name="close" size={22} color={colors.accent} />
              </Pressable>
              <HeartButton key={recipe.id} recipe={recipe} />
            </View>

            <View style={styles.sheet}>
              <ScrollView
                style={styles.content}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
              >
                <Text style={styles.title} accessibilityRole="header">{recipe.name}</Text>
                <Text style={styles.meta}>
                  {s.common.minutes(recipe.prepTime)}{recipe.servings ? ` · ${s.detail.servings(recipe.servings)}` : ''}
                </Text>

                <View style={styles.macroStrip}>
                  {macros.map(({ label, value }, index) => (
                    <View key={label} style={[styles.macroItem, index > 0 && styles.macroDivider]}>
                      <Text style={styles.macroValue}>{value}</Text>
                      <Text style={styles.macroLabel}>{label}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.macroNote}>{s.detail.perServing}</Text>

                <Text style={styles.sectionTitle}>{s.detail.ingredients}</Text>
                {recipe.ingredients.map((ingredient, index) => (
                  <StaggeredItem key={`ing-${index}`} index={index} baseDelay={150}>
                    <View style={styles.ingredientRow}>
                      <View style={styles.dot} />
                      <Text style={styles.ingredientText}>{ingredient}</Text>
                    </View>
                  </StaggeredItem>
                ))}

                <View style={styles.sectionSpacer} />

                <Text style={styles.sectionTitle}>{s.detail.steps}</Text>
                {recipe.steps.map((step, index) => (
                  <StaggeredItem key={`step-${index}`} index={ingredientCount + index} baseDelay={150}>
                    <View style={styles.stepRow}>
                      <Text style={styles.stepNumber}>{index + 1}.</Text>
                      <Text style={styles.stepText}>{step}</Text>
                    </View>
                  </StaggeredItem>
                ))}

                {recipe.id.startsWith('mealdb-') && (
                  <Text style={styles.sourceNote}>{s.detail.source}</Text>
                )}

                <View style={styles.bottomSpacer} />
              </ScrollView>
            </View>
          </Animated.View>
        </PanGestureHandler>
      </View>
    </Modal>
  );
});

RecipeDetailOverlay.displayName = 'RecipeDetailOverlay';

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.backdrop,
  },
  centerContainer: {
    flex: 1,
  },
  cardContainer: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  hero: {
    width: '100%',
    height: HERO_HEIGHT,
  },
  heroActions: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  roundButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heartIcon: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  hidden: {
    opacity: 0,
  },
  sheet: {
    flex: 1,
    marginTop: -radius.xl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  title: {
    fontFamily: typography.displayFont,
    fontSize: typography.heading1,
    color: colors.textPrimary,
    lineHeight: typography.heading1 * typography.lineHeightTight,
  },
  meta: {
    fontFamily: typography.bodyFont,
    fontSize: typography.bodySmall,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  macroStrip: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.cardInner,
    backgroundColor: colors.accent,
  },
  macroItem: {
    flex: 1,
    alignItems: 'center',
  },
  macroDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.onAccentMuted,
  },
  macroValue: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.subheading,
    color: colors.onAccent,
  },
  macroLabel: {
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    color: colors.plate,
  },
  macroNote: {
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    color: colors.textMuted,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  sourceNote: {
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    color: colors.textMuted,
    marginTop: spacing.xl,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxl,
  },
  sectionTitle: {
    fontFamily: typography.displayFont,
    fontSize: 20,
    color: colors.accent,
    marginBottom: spacing.sm,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
    flexShrink: 0,
  },
  ingredientText: {
    fontFamily: typography.bodyFont,
    fontSize: typography.body,
    color: colors.textPrimary,
    flex: 1,
  },
  sectionSpacer: {
    height: spacing.xl,
  },
  stepRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  stepNumber: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.body,
    color: colors.accent,
    flexShrink: 0,
    minWidth: 20,
  },
  stepText: {
    fontFamily: typography.bodyFont,
    fontSize: typography.body,
    color: colors.textPrimary,
    lineHeight: typography.body * typography.lineHeightNormal,
    flex: 1,
  },
  bottomSpacer: {
    height: spacing.xxl,
  },
});

export default RecipeDetailOverlay;
