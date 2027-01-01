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
