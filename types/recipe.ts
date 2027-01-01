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
  category?: 'yemek' | 'icecek'; // DB entegrasyonunda zorunlu hale gelecek
  servings?: number; // besin değerleri 1 porsiyon, malzemeler tüm porsiyonlar için; eski AI tariflerinde yok
  imageUrl?: string | null; // tam adres; AI tariflerinde yok
}

/**
 * LLM servisinden dönen yanıt yapısı.
 */
export interface LLMResponse {
  suggestion: string;
  recipes: Recipe[];
}
