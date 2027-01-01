import { create } from 'zustand';
import { CalorieResult } from '../types/calorie';
import { getStrings } from '../hooks/useStrings';
import { analyzeFood } from '../services/aiService';

interface CalorieStore {
  currentResult: CalorieResult | null;
  isAnalyzing: boolean;
  error: string | null;
  setAnalyzing: (v: boolean) => void;
  analyzeImage: (base64Image: string) => Promise<void>;
  setResult: (r: CalorieResult) => void;
  clearResult: () => void;
}

/**
 * Kalori analizi sürecini yöneten Zustand store.
 * Persist içermez, sadece oturum süresince veriyi tutar.
 */
export const useCalorieStore = create<CalorieStore>((set) => ({
  currentResult: null,
  isAnalyzing: false,
  error: null,

  setAnalyzing: (v: boolean) => set({ isAnalyzing: v }),

  analyzeImage: async (base64Image: string) => {
    set({ isAnalyzing: true, error: null });
    try {
      const result = await analyzeFood(base64Image);
      set({ currentResult: result, isAnalyzing: false });
    } catch (err) {
      set({
        isAnalyzing: false,
        error: err instanceof Error ? err.message : getStrings().analysis.error,
      });
    }
  },

  setResult: (r: CalorieResult) => set({ currentResult: r }),

  clearResult: () => set({ currentResult: null, error: null }),
}));
