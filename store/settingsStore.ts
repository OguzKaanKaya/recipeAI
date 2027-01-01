import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AvoidId, BodyProfile, Diet, Goal, Language } from '../types/settings';

export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 12;
const MAX_DISLIKED = 20;

interface SettingsStore {
  language: Language;
  servings: number;
  diet: Diet;
  avoid: AvoidId[];
  disliked: string[];
  hideAlcohol: boolean;
  lowCalorie: boolean;
  /** İlk açılış soruları tamamlandı mı? */
  onboarded: boolean;
  goal: Goal | null;
  /** Beden bilgileri yalnızca telefonda kalır; AI isteklerine eklenmez. */
  profile: BodyProfile | null;
  finishOnboarding: (goal: Goal, profile: BodyProfile | null) => void;
  setLanguage: (language: Language) => void;
  setServings: (servings: number) => void;
  setDiet: (diet: Diet) => void;
  toggleAvoid: (id: AvoidId) => void;
  addDisliked: (name: string) => void;
  removeDisliked: (name: string) => void;
  setHideAlcohol: (value: boolean) => void;
  setLowCalorie: (value: boolean) => void;
}

/** Kayıtlı ayarların okunması bitti mi? Okuma hata verse de `true` olur. */
export const useSettingsReady = create<{ ready: boolean }>()(() => ({ ready: false }));

/**
 * Kullanıcı ayarları. Telefonda (AsyncStorage) saklanır, hesap gerektirmez.
 * Beslenme tercihleri yalnızca AI önerilerinde kullanılır.
 */
export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      language: 'tr',
      servings: 2,
      diet: 'all',
      avoid: ['pork'],
      disliked: [],
      hideAlcohol: false,
      lowCalorie: false,
      onboarded: false,
      goal: null,
      profile: null,

      finishOnboarding: (goal, profile) => set({ onboarded: true, goal, profile }),

      setLanguage: (language) => set({ language }),

      setServings: (servings) =>
        set({ servings: Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, servings)) }),

      setDiet: (diet) => set({ diet }),

      toggleAvoid: (id) =>
        set((state) => ({
          avoid: state.avoid.includes(id)
            ? state.avoid.filter((a) => a !== id)
            : [...state.avoid, id],
        })),

      addDisliked: (name) =>
        set((state) => {
          const value = name.trim();
          const exists = state.disliked.some(
            (d) => d.toLocaleLowerCase('tr') === value.toLocaleLowerCase('tr')
          );
          if (!value || exists || state.disliked.length >= MAX_DISLIKED) return state;
          return { disliked: [...state.disliked, value] };
        }),

      removeDisliked: (name) =>
        set((state) => ({ disliked: state.disliked.filter((d) => d !== name) })),

      setHideAlcohol: (hideAlcohol) => set({ hideAlcohol }),

      setLowCalorie: (lowCalorie) => set({ lowCalorie }),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => () => useSettingsReady.setState({ ready: true }),
    }
  )
);
