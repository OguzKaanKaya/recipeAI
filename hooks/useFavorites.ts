import { useCallback } from 'react';
import { useFavoritesStore } from '../store/favoritesStore';
import { Recipe } from '../types/recipe';

/**
 * Favorilere erişim katmanı. AI tarifleri veritabanında olmadığı için tam kopya olarak,
 * veritabanı tarifleri ise yalnızca ID ile saklanır.
 */
export const useFavorites = () => {
  const favorites = useFavoritesStore((state) => state.favorites);
  const addFavorite = useFavoritesStore((state) => state.addFavorite);
  const removeFavorite = useFavoritesStore((state) => state.removeFavorite);
  const isFavorite = useFavoritesStore((state) => state.isFavorite);

  const savedAiRecipes = useFavoritesStore((state) => state.savedAiRecipes);
  const saveAiRecipe = useFavoritesStore((state) => state.saveAiRecipe);
  const unsaveAiRecipe = useFavoritesStore((state) => state.unsaveAiRecipe);
  const isAiSaved = useFavoritesStore((state) => state.isAiSaved);

  const isSaved = useCallback(
    (id: string) => isFavorite(id) || isAiSaved(id),
    [isFavorite, isAiSaved]
  );

  const toggleRecipe = useCallback((recipe: Recipe) => {
    if (isSaved(recipe.id)) {
      removeFavorite(recipe.id);
      unsaveAiRecipe(recipe.id);
    } else if (recipe.id.startsWith('ai_')) {
      saveAiRecipe(recipe);
    } else {
      addFavorite(recipe.id);
    }
  }, [isSaved, addFavorite, removeFavorite, saveAiRecipe, unsaveAiRecipe]);

  return { favorites, savedAiRecipes, isSaved, toggleRecipe };
};
