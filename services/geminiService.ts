import { CalorieResult } from '../types/calorie';
import { LLMResponse } from '../types/recipe';
import { colors } from '../constants/colors';
import { strings } from '../constants/strings';
import { getStrings } from '../hooks/useStrings';
import { useSettingsStore } from '../store/settingsStore';
import { FilterId } from '../types/settings';

const LANGUAGE_NAMES = { tr: 'Turkish', en: 'English' } as const;

const BASE_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

async function callGemini(parts: object[]): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  const response = await fetch(`${BASE_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts }] }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error?.message ?? getStrings().ai.apiError(response.status));
  }

  const data = await response.json();
  const text: string = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  return text;
}

function extractJson(text: string): unknown {
  // Strip markdown code fences if present
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return JSON.parse(fenced[1]);
  // Fall back to first { } or [ ] block
  const bare = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (bare) return JSON.parse(bare[1]);
  throw new Error('Geçersiz API yanıtı.');
}

export async function analyzeFood(base64Image: string): Promise<CalorieResult> {
  const s = getStrings();
  const language = LANGUAGE_NAMES[useSettingsStore.getState().language];
  const prompt =
    'You are a nutrition expert. Analyze this food image and estimate the nutritional values for a typical serving.\n' +
    'Return ONLY a valid JSON object with NO markdown, NO explanation:\n' +
    `{"name":"food name in ${language}","calories":300,"protein":10,"carbs":40,"fat":8}\n` +
    'Replace the example numbers with real estimated values. calories must be a positive integer.';

  const text = await callGemini([
    { inline_data: { mime_type: 'image/jpeg', data: base64Image } },
    { text: prompt },
  ]);

  console.log('[Gemini] analyzeFood raw response:', text);

  let parsed: any;
  try {
    parsed = extractJson(text);
  } catch {
    throw new Error(s.analysis.unreadable);
  }

  console.log('[Gemini] parsed:', JSON.stringify(parsed));

  const protein = Number(parsed.protein ?? 0);
  const carbs = Number(parsed.carbs ?? parsed.carbohydrates ?? 0);
  const fat = Number(parsed.fat ?? parsed.fats ?? 0);
  const apiCalories = Number(parsed.calories ?? parsed.kcal ?? parsed.total_calories ?? 0);
  const calories = apiCalories || Math.round(protein * 4 + carbs * 4 + fat * 9);

  return {
    foodName: parsed.name ?? s.analysis.unknownFood,
    totalCalories: calories,
    breakdown: [
      {
        name: s.nutrients.carbs,
        calories: Math.round(carbs * 4),
        grams: carbs,
        color: colors.nutrientCarbs,
      },
      {
        name: s.nutrients.protein,
        calories: Math.round(protein * 4),
        grams: protein,
        color: colors.nutrientProtein,
      },
      {
        name: s.nutrients.fat,
        calories: Math.round(fat * 9),
        grams: fat,
        color: colors.nutrientFats,
      },
    ],
    nutrients: [
      { label: s.nutrients.protein, value: protein, unit: 'g', icon: 'food-drumstick', color: colors.nutrientProtein },
      { label: s.nutrients.carbsShort, value: carbs, unit: 'g', icon: 'barley', color: colors.nutrientCarbs },
      { label: s.nutrients.fat, value: fat, unit: 'g', icon: 'oil', color: colors.nutrientFats },
    ],
  };
}

/**
 * Ayarlardaki porsiyon ve beslenme tercihlerini prompt kurallarına çevirir.
 * Kurallar İngilizce yazılır; kullanıcının dili yalnızca yanıtı etkiler.
 */
function preferenceRules(): string {
  const { servings, diet, avoid, disliked, hideAlcohol, lowCalorie } = useSettingsStore.getState();
  const { avoids } = strings.en.preferences;
  const rules = [`Ingredient amounts must be for ${servings} serving(s).`];
  if (diet !== 'all') rules.push(`Every recipe must be ${diet}.`);
  if (avoid.length > 0) {
    rules.push(`Never use these or anything made from them: ${avoid.map((id) => avoids[id]).join(', ')}.`);
  }
  if (hideAlcohol) rules.push('Never use alcohol, including cooking wine.');
  if (disliked.length > 0) rules.push(`Do not use these disliked ingredients: ${disliked.join(', ')}.`);
  if (lowCalorie) rules.push('Prefer low-calorie recipes.');
  return `Rules for every recipe, even if the request or filters say otherwise: ${rules.join(' ')}`;
}

export async function suggestRecipes(userInput: string, filters: FilterId[]): Promise<LLMResponse> {
  const s = getStrings();
  const settings = useSettingsStore.getState();
  const language = LANGUAGE_NAMES[settings.language];
  const filterText = filters.length > 0 ? filters.map((id) => strings.en.filters[id]).join(', ') : 'none';
  const prompt =
    `Suggest 3 recipes based on: "${userInput}". Filters: ${filterText}.\n` +
    `${preferenceRules()}\n` +
    'Return ONLY a JSON array, no markdown, no explanation, all text in ' + language + ':\n' +
    '[{"id":"1","name":"Tarif Adı","description":"1 cümle açıklama","calories":400,"prepTime":20,"protein":20,"carbs":40,"fat":15,"tags":[],"thumbnail":"#FF6B6B","ingredients":["malzeme 1","malzeme 2","malzeme 3"],"steps":["adım 1","adım 2","adım 3"]}]\n' +
    'protein, carbs, fat fields are REQUIRED. Estimate them in grams. calories, protein, carbs and fat are per serving.';

  const text = await callGemini([{ text: prompt }]);

  let parsed: any;
  try {
    parsed = extractJson(text);
  } catch {
    throw new Error(s.ai.suggestError);
  }

  const recipeList = Array.isArray(parsed) ? parsed : (parsed.recipes ?? []);

  const searchTs = Date.now();
  return {
    suggestion: '',
    recipes: recipeList.map((r: any, i: number) => ({
      id: `ai_${searchTs}_${i}`,
      name: r.name,
      description: r.description ?? '',
      calories: r.calories ?? 0,
      prepTime: r.prepTime ?? 30,
      protein: r.protein ?? 0,
      carbs: r.carbs ?? 0,
      fat: r.fat ?? 0,
      tags: r.tags ?? [],
      thumbnail: r.thumbnail ?? '#FF6B6B',
      ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
      steps: Array.isArray(r.steps) ? r.steps : [],
      servings: settings.servings,
    })),
  };
}
