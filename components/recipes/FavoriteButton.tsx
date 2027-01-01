import React, { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { Recipe } from '../../types/recipe';
import { useStrings } from '../../hooks/useStrings';
import { useFavorites } from '../../hooks/useFavorites';
import AnimatedPressable from '../shared/AnimatedPressable';

interface Props {
  recipe: Recipe;
  size?: number;
}

const FavoriteButton = React.memo(({ recipe, size = 20 }: Props) => {
  const s = useStrings();
  const { isSaved, toggleRecipe } = useFavorites();
  const active = isSaved(recipe.id);

  const scale = useSharedValue(1);
  const fillOpacity = useSharedValue(active ? 1 : 0);

  // Also follows changes made elsewhere, such as in the detail view.
  useEffect(() => {
    fillOpacity.value = withTiming(active ? 1 : 0, { duration: 300 });
  }, [active, fillOpacity]);

  const handlePress = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    toggleRecipe(recipe);

    scale.value = withSpring(1.4, { mass: 0.3, damping: 8 }, () => {
      scale.value = withSpring(1.0);
    });
  }, [recipe, toggleRecipe, scale]);

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const filledStyle = useAnimatedStyle(() => ({
    opacity: fillOpacity.value,
  }));

  const emptyStyle = useAnimatedStyle(() => ({
    opacity: 1 - fillOpacity.value,
  }));

  return (
    <AnimatedPressable
      onPress={handlePress}
      style={[styles.container, scaleStyle]}
      accessibilityRole="button"
      accessibilityLabel={active ? s.common.removeFavorite : s.common.addFavorite}
      accessibilityState={{ selected: active }}
    >
      {/* Boş kalp (gri) */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.iconCenter, emptyStyle]}>
        <Ionicons name="heart-outline" size={size} color={colors.favoriteInactive} />
      </Animated.View>

      {/* Dolu kalp */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.iconCenter, filledStyle]}>
        <Ionicons name="heart" size={size} color={colors.favoriteActive} />
      </Animated.View>

      {/* Invisible placeholder for sizing; Android draws a "transparent" icon in black */}
      <Ionicons name="heart-outline" size={size} style={styles.hidden} />
    </AnimatedPressable>
  );
});

FavoriteButton.displayName = 'FavoriteButton';

const styles = StyleSheet.create({
  container: {
    padding: spacing.xs,
    position: 'relative',
  },
  hidden: {
    opacity: 0,
  },
  iconCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    top: spacing.xs,
    left: spacing.xs,
    right: spacing.xs,
    bottom: spacing.xs,
  },
});

export default FavoriteButton;
