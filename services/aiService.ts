import { CalorieResult } from '../types/calorie';
import { LLMResponse } from '../types/recipe';
import { colors } from '../constants/colors';
import { ApiError, apiPost } from './apiClient';

const OFFLINE = 'Yapay zekâ için internet bağlantısı gerekiyor. Bağlantını kontrol edip tekrar dene.';
const UNAVAILABLE = 'Yapay zekâya şu anda ulaşılamıyor. Lütfen biraz sonra tekrar dene.';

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
    throw new Error(err.userMessage ?? (err.problem === 'offline' ? OFFLINE : UNAVAILABLE));
  }
}

export async function suggestRecipes(userInput: string, filters: string[]): Promise<LLMResponse> {
  const answer = await askAi<LLMResponse>('/ai/suggest', { text: userInput, filters });
  if (!Array.isArray(answer?.recipes)) throw new Error(UNAVAILABLE);
  return answer;
}

export async function analyzeFood(base64Image: string): Promise<CalorieResult> {
  const answer = await askAi<FoodAnalysis>('/ai/analyze', { image: base64Image });
  if (typeof answer?.calories !== 'number') throw new Error(UNAVAILABLE);
  const { name, calories, protein, carbs, fat } = answer;

  return {
    foodName: name,
    totalCalories: calories,
    breakdown: [
      {
        name: 'Karbonhidrat',
        calories: Math.round(carbs * 4),
        grams: carbs,
        color: colors.nutrientCarbs,
      },
      {
        name: 'Protein',
        calories: Math.round(protein * 4),
        grams: protein,
        color: colors.nutrientProtein,
      },
      {
        name: 'Yağ',
        calories: Math.round(fat * 9),
        grams: fat,
        color: colors.nutrientFats,
      },
    ],
    nutrients: [
      { label: 'Protein', value: protein, unit: 'g', icon: 'food-drumstick', color: colors.nutrientProtein },
      { label: 'Carbs', value: carbs, unit: 'g', icon: 'barley', color: colors.nutrientCarbs },
      { label: 'Fats', value: fat, unit: 'g', icon: 'oil', color: colors.nutrientFats },
    ],
  };
}
