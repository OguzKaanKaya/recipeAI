import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Recipe } from '../../types/recipe';

interface Props {
  recipe: Recipe;
  /** Size and corners. */
  style: StyleProp<ViewStyle>;
  /** Leave it out where the recipe name is already read next to the image. */
  accessibilityLabel?: string;
}

/**
 * Photo of a recipe. The recipe's color stays visible while the photo loads, when it can't be
 * loaded, and for AI recipes, which have no photo. Photos are kept on the phone.
 */
const RecipeImage = React.memo(({ recipe, style, accessibilityLabel }: Props) => (
  <View style={[styles.container, style, { backgroundColor: recipe.thumbnail }]}>
    {recipe.imageUrl ? (
      <Image
        source={recipe.imageUrl}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="disk"
        recyclingKey={recipe.id}
        transition={200}
        accessible={!!accessibilityLabel}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole={accessibilityLabel ? 'image' : undefined}
      />
    ) : null}
  </View>
));

RecipeImage.displayName = 'RecipeImage';

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});

export default RecipeImage;
