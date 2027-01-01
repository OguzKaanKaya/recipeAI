import { CalorieResult } from '../types/calorie';
import { LLMResponse } from '../types/recipe';
import { colors } from '../constants/colors';
import { strings } from '../constants/strings';
import { getStrings } from '../hooks/useStrings';
import { useSettingsStore } from '../store/settingsStore';
import { FilterId } from '../types/settings';
import { ApiError, apiPost } from './apiClient';

interface FoodAnalysis {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** Calls an AI endpoint. Rejects with an error whose message can be shown to the user. */
async function askAi<T>(path: string, body: object): Promise<T> {
  try {
    return await apiPost<T>(path, body);
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    console.warn(`[ai] ${path}: ${err.message}`);
    const { offline, unavailable } = getStrings().ai;
    throw new Error(err.userMessage ?? (err.problem === 'offline' ? offline : unavailable));
  }
}

/** Asks for recipes that fit the text, the filters, and the saved food preferences. */
export async function suggestRecipes(userInput: string, filters: FilterId[]): Promise<LLMResponse> {
  // Only these fields: the body details in the same store must stay on the phone.
  const { servings, diet, avoid, disliked, hideAlcohol, lowCalorie } = useSettingsStore.getState();
  const answer = await askAi<LLMResponse>('/ai/suggest', {
    text: userInput,
    // The server expects Turkish labels, whatever the language of the interface is.
    filters: filters.map((id) => strings.tr.filters[id]),
    preferences: { servings, diet, avoid, disliked, hideAlcohol, lowCalorie },
  });
  if (!Array.isArray(answer?.recipes)) throw new Error(getStrings().ai.unavailable);
  return answer;
}

export async function analyzeFood(base64Image: string): Promise<CalorieResult> {
  const answer = await askAi<FoodAnalysis>('/ai/analyze', { image: base64Image });
  if (typeof answer?.calories !== 'number') throw new Error(getStrings().ai.unavailable);
  const { name, calories, protein, carbs, fat } = answer;
  const { nutrients } = getStrings();

  return {
    foodName: name,
    totalCalories: calories,
    breakdown: [
      {
        name: nutrients.carbs,
        calories: Math.round(carbs * 4),
        grams: carbs,
        color: colors.nutrientCarbs,
      },
      {
        name: nutrients.protein,
        calories: Math.round(protein * 4),
        grams: protein,
        color: colors.nutrientProtein,
      },
      {
        name: nutrients.fat,
        calories: Math.round(fat * 9),
        grams: fat,
        color: colors.nutrientFats,
      },
    ],
    nutrients: [
      { label: nutrients.protein, value: protein, unit: 'g', icon: 'food-drumstick', color: colors.nutrientProtein },
      { label: nutrients.carbsShort, value: carbs, unit: 'g', icon: 'barley', color: colors.nutrientCarbs },
      { label: nutrients.fat, value: fat, unit: 'g', icon: 'oil', color: colors.nutrientFats },
    ],
  };
}
