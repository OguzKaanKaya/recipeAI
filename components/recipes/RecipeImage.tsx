import React, { useCallback, useEffect, useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { Recipe } from '../../types/recipe';

interface Props {
  recipe: Recipe;
  /** Size and corners. */
  style: StyleProp<ViewStyle>;
  iconSize?: number;
  /** Leave it out where the recipe name is already read next to the image. */
  accessibilityLabel?: string;
}

/**
 * Photo of a recipe. AI recipes, which have no photo, and photos that can't be loaded show an
 * icon on a beige background instead. Photos are kept on the phone.
 */
const RecipeImage = React.memo(({ recipe, style, iconSize = 22, accessibilityLabel }: Props) => {
  const { id, imageUrl } = recipe;
  const [failed, setFailed] = useState(false);
  const handleError = useCallback(() => setFailed(true), []);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  return (
    <View style={[styles.container, style]}>
      {imageUrl && !failed ? (
        <Image
          source={imageUrl}
          onError={handleError}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="disk"
          recyclingKey={id}
          transition={200}
          accessible={!!accessibilityLabel}
          accessibilityLabel={accessibilityLabel}
          accessibilityRole={accessibilityLabel ? 'image' : undefined}
        />
      ) : (
        <MaterialCommunityIcons name="silverware-fork-knife" size={iconSize} color={colors.accent} />
      )}
    </View>
  );
});

RecipeImage.displayName = 'RecipeImage';

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.plate,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
});

export default RecipeImage;
