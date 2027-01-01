export type Language = 'tr' | 'en';

export const DIETS = ['all', 'vegetarian', 'vegan'] as const;
export type Diet = (typeof DIETS)[number];

export const AVOID_IDS = ['pork', 'gluten', 'dairy', 'egg', 'nuts', 'seafood', 'soy'] as const;
export type AvoidId = (typeof AVOID_IDS)[number];

export const FILTER_IDS = [
  'quick',
  'glutenFree',
  'vegan',
  'highProtein',
  'vegetarian',
  'lowCalorie',
  'onePot',
  'dessert',
] as const;
export type FilterId = (typeof FILTER_IDS)[number];

/** `recipes`: kalori hedefi istemeyen, yalnızca tarif arayan kullanıcı. */
export type Goal = 'lose' | 'gain' | 'recipes';
export type CalorieGoal = Exclude<Goal, 'recipes'>;

export const GENDERS = ['female', 'male', 'unspecified'] as const;
export type Gender = (typeof GENDERS)[number];

export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'high'] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];

export interface BodyProfile {
  gender: Gender;
  age: number;
  /** cm */
  height: number;
  /** kg */
  weight: number;
  activity: ActivityLevel;
}
