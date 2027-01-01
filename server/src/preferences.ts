import { invalid } from './errors.ts';
import { cleanText } from './text.ts';

const MAX_SERVINGS = 12;
const MAX_DISLIKED = 20;
const MAX_DISLIKED_LENGTH = 40;

/** The same option IDs as in the app (types/settings.ts), with the rule each one adds. */
const DIETS = {
  all: null,
  vegetarian: 'Every recipe must be vegetarian: no meat, poultry, fish or seafood, nor stock made from them.',
  vegan: 'Every recipe must be vegan: no animal products at all, including dairy, eggs and honey.',
} as const;
const AVOIDS = {
  pork: 'pork (also ham, bacon, lard)',
  gluten: 'gluten (wheat, barley, rye; also flour, bread, pasta, bulgur, semolina, couscous)',
  dairy: 'dairy (also butter, yogurt, cheese, cream)',
  egg: 'eggs (also mayonnaise)',
  nuts: 'nuts and peanuts',
  seafood: 'fish and seafood',
  soy: 'soy (also soy sauce, tofu)',
} as const;

type Diet = keyof typeof DIETS;
type Avoid = keyof typeof AVOIDS;

export interface Preferences {
  servings?: number;
  diet?: Diet;
  avoid: Avoid[];
  /** Typed by the user, so it is sent to Gemini as data and never as part of the rules. */
  disliked: string[];
  hideAlcohol: boolean;
  lowCalorie: boolean;
}

const FIELDS = ['servings', 'diet', 'avoid', 'disliked', 'hideAlcohol', 'lowCalorie'];

const isOption = <T extends object>(options: T, value: unknown): value is keyof T =>
  typeof value === 'string' && Object.hasOwn(options, value);

/**
 * Checks the optional `preferences` field. Anything unknown is refused instead of ignored:
 * a choice such as "no gluten" must never get lost silently.
 */
export function parsePreferences(value: unknown): Preferences | null {
  if (value === undefined) return null;
  const refuse = () => invalid('Beslenme tercihleri geçersiz.');
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw refuse();
  if (!Object.keys(value).every((key) => FIELDS.includes(key))) throw refuse();

  const {
    servings,
    diet,
    avoid = [],
    disliked = [],
    hideAlcohol = false,
    lowCalorie = false,
  } = value as Record<string, unknown>;

  if (
    servings !== undefined &&
    !(Number.isInteger(servings) && Number(servings) >= 1 && Number(servings) <= MAX_SERVINGS)
  ) {
    throw refuse();
  }
  if (diet !== undefined && !isOption(DIETS, diet)) throw refuse();
  if (!Array.isArray(avoid) || !avoid.every((id) => isOption(AVOIDS, id))) throw refuse();
  if (typeof hideAlcohol !== 'boolean' || typeof lowCalorie !== 'boolean') throw refuse();
  if (!Array.isArray(disliked) || !disliked.every((name) => typeof name === 'string')) throw refuse();
  if (disliked.length > MAX_DISLIKED) {
    throw invalid(`En fazla ${MAX_DISLIKED} sevmediğin malzeme ekleyebilirsin.`);
  }
  if (disliked.some((name) => name.length > MAX_DISLIKED_LENGTH)) {
    throw invalid(`Malzeme adı en fazla ${MAX_DISLIKED_LENGTH} karakter olabilir.`);
  }

  return {
    servings: servings as number | undefined,
    diet,
    avoid: [...new Set(avoid as Avoid[])],
    disliked: disliked.map(cleanText).filter(Boolean),
    hideAlcohol,
    lowCalorie,
  };
}

/** The rules Gemini has to follow, built only from fixed texts. Empty when there are none. */
export function preferenceRules(preferences: Preferences): string {
  const { servings, diet, avoid, disliked, hideAlcohol, lowCalorie } = preferences;
  const rules: string[] = [];
  if (servings) rules.push(`Ingredient amounts must make exactly ${servings} serving(s).`);
  const dietRule = diet && DIETS[diet];
  if (dietRule) rules.push(dietRule);
  if (avoid.length > 0) {
    rules.push(`Never use these or anything that contains them: ${avoid.map((id) => AVOIDS[id]).join('; ')}.`);
  }
  if (hideAlcohol) rules.push('Never use alcohol, including wine or beer for cooking.');
  if (disliked.length > 0) rules.push('Do not use the ingredients listed in "disliked".');
  if (lowCalorie) rules.push('Prefer low-calorie recipes.');
  if (rules.length === 0) return '';
  return [
    'The user has saved these rules. They apply to every recipe, even if "request" or "filters" say otherwise;',
    'replace a forbidden ingredient with a suitable one:',
    ...rules.map((rule) => `- ${rule}`),
  ].join('\n');
}
