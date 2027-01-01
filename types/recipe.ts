/**
 * Yemek tarifi veri yapısı.
 * Kaynak: AGENTS.md
 */
export interface Recipe {
  id: string;
  name: string;
  description: string;
  calories: number;
  prepTime: number; // dakika cinsinden
  protein: number; // gram
  carbs: number;   // gram
  fat: number;     // gram
  tags: string[];
  thumbnail: string; // hex renk kodu; fotoğraf için bkz. imageUrl
  ingredients: string[];
  steps: string[];
  servings?: number; // kaynak vermiyorsa detayda gösterilmez
  imageUrl?: string | null; // backend'den gelir; yoksa simge gösterilir
  category?: 'yemek' | 'icecek'; // DB entegrasyonunda zorunlu hale gelecek
}

/**
 * LLM servisinden dönen yanıt yapısı.
 */
export interface LLMResponse {
  suggestion: string;
  recipes: Recipe[];
}
