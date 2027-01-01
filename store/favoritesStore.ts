import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Recipe } from '../types/recipe';

// Veritabanı tariflerinin ID biçimleri (r001: kaldırılan eski test tarifleri)
const DB_RECIPE_ID = /^(r\d{3}|mealdb-\d+)$/;

interface FavoritesStore {
  // DB tarifler — sadece ID saklanır, veri DB'den çekilir
  favorites: string[];
  addFavorite: (id: string) => void;
  removeFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;

  // AI önerisi tarifler — tam Recipe objesi saklanır (DB'de kaydı yok)
  savedAiRecipes: Recipe[];
  saveAiRecipe: (recipe: Recipe) => void;
  unsaveAiRecipe: (id: string) => void;
  isAiSaved: (id: string) => boolean;
}

export const useFavoritesStore = create<FavoritesStore>()(
  persist(
    (set, get) => ({
      favorites: [],

      addFavorite: (id: string) => {
        if (!get().favorites.includes(id)) {
          set((state) => ({ favorites: [...state.favorites, id] }));
        }
      },

      removeFavorite: (id: string) => {
        set((state) => ({
          favorites: state.favorites.filter((favId) => favId !== id),
        }));
      },

      isFavorite: (id: string) => get().favorites.includes(id),

      savedAiRecipes: [],

      saveAiRecipe: (recipe: Recipe) => {
        if (!get().savedAiRecipes.find((r) => r.id === recipe.id)) {
          set((state) => ({ savedAiRecipes: [...state.savedAiRecipes, recipe] }));
        }
      },

      unsaveAiRecipe: (id: string) => {
        set((state) => ({
          savedAiRecipes: state.savedAiRecipes.filter((r) => r.id !== id),
        }));
      },

      isAiSaved: (id: string) => !!get().savedAiRecipes.find((r) => r.id === id),
    }),
    {
      name: 'favorites-storage',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      // Sürüm 0, veritabanı tariflerini de tam kopya olarak saklıyordu; yalnızca ID'leri kalır.
      migrate: (persisted) => {
        const old = persisted as Partial<Pick<FavoritesStore, 'favorites' | 'savedAiRecipes'>>;
        const saved = old.savedAiRecipes ?? [];
        const dbIds = saved.map((r) => r.id).filter((id) => DB_RECIPE_ID.test(id));
        return {
          favorites: [...new Set([...(old.favorites ?? []), ...dbIds])],
          savedAiRecipes: saved.filter((r) => !DB_RECIPE_ID.test(r.id)),
        };
      },
    }
  )
);
