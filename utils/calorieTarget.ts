import { ActivityLevel, BodyProfile, CalorieGoal, Gender } from '../types/settings';

/** Formda kabul edilen aralıklar. 18 yaş altı için hedef hesaplanmaz. */
export const PROFILE_LIMITS = {
  age: { min: 18, max: 100 },
  height: { min: 120, max: 230 },
  weight: { min: 30, max: 300 },
} as const;

// Mifflin-St Jeor sabiti; cinsiyet belirtilmezse ikisinin ortalaması.
const GENDER_OFFSET: Record<Gender, number> = { female: -161, male: 5, unspecified: -78 };
const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
};
/** Hiçbir hedefin altına inmediği günlük değer. */
const MIN_TARGET: Record<Gender, number> = { female: 1200, male: 1500, unspecified: 1350 };
const UNDERWEIGHT_BMI = 18.5;

export interface CalorieTarget {
  target: number;
  maintenance: number;
  /** Boya göre kilo zaten düşük: kalori açığı önerilmez, koruma değeri verilir. */
  underweight: boolean;
}

const round10 = (n: number) => Math.round(n / 10) * 10;

/**
 * Tahmini günlük kalori hedefi: kilo vermek için ihtiyacın %15 altı,
 * kilo almak için %10 üstü.
 */
export function calculateCalorieTarget(profile: BodyProfile, goal: CalorieGoal): CalorieTarget {
  const { gender, age, height, weight, activity } = profile;
  const bmr = 10 * weight + 6.25 * height - 5 * age + GENDER_OFFSET[gender];
  const need = Math.max(bmr * ACTIVITY_FACTOR[activity], MIN_TARGET[gender]);
  const maintenance = round10(need);
  const underweight = weight / (height / 100) ** 2 < UNDERWEIGHT_BMI;

  if (goal === 'gain') return { target: round10(need * 1.1), maintenance, underweight: false };
  if (underweight) return { target: maintenance, maintenance, underweight };
  const target = Math.max(round10(need * 0.85), MIN_TARGET[gender]);
  return { target, maintenance, underweight };
}
