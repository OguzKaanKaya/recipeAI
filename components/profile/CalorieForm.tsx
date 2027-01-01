import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../../constants/colors';
import { radius, spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { useStrings } from '../../hooks/useStrings';
import {
  ACTIVITY_LEVELS,
  ActivityLevel,
  BodyProfile,
  CalorieGoal,
  Gender,
  GENDERS,
} from '../../types/settings';
import { calculateCalorieTarget, PROFILE_LIMITS } from '../../utils/calorieTarget';
import ChoiceChip from '../settings/ChoiceChip';
import SettingsSection from '../settings/SettingsSection';
import AnimatedPressable from '../shared/AnimatedPressable';

interface Props {
  goal: CalorieGoal;
  initialProfile: BodyProfile | null;
  submitLabel: string;
  onSubmit: (profile: BodyProfile) => void;
}

type NumberField = keyof typeof PROFILE_LIMITS;
const NUMBER_FIELDS: NumberField[] = ['age', 'height', 'weight'];

const parse = (text: string) => Number(text.trim().replace(',', '.'));
const inRange = (field: NumberField, text: string) => {
  const value = parse(text);
  return value >= PROFILE_LIMITS[field].min && value <= PROFILE_LIMITS[field].max;
};

/** Beden bilgisi formu. Bütün alanlar geçerli olunca günlük kaloriyi gösterir. */
const CalorieForm = ({ goal, initialProfile, submitLabel, onSubmit }: Props) => {
  const s = useStrings();
  const [gender, setGender] = useState<Gender | null>(initialProfile?.gender ?? null);
  const [activity, setActivity] = useState<ActivityLevel | null>(initialProfile?.activity ?? null);
  const [numbers, setNumbers] = useState<Record<NumberField, string>>({
    age: initialProfile ? String(initialProfile.age) : '',
    height: initialProfile ? String(initialProfile.height) : '',
    weight: initialProfile ? String(initialProfile.weight) : '',
  });
  const [touched, setTouched] = useState<Partial<Record<NumberField, boolean>>>({});

  const valid = NUMBER_FIELDS.every((field) => inRange(field, numbers[field]));
  const profile: BodyProfile | null =
    gender && activity && valid
      ? {
          gender,
          activity,
          age: Math.floor(parse(numbers.age)),
          height: parse(numbers.height),
          weight: parse(numbers.weight),
        }
      : null;
  const result = profile && calculateCalorieTarget(profile, goal);
  const invalidField = NUMBER_FIELDS.find(
    (field) => touched[field] && numbers[field] !== '' && !inRange(field, numbers[field])
  );

  const handleSubmit = useCallback(() => {
    if (profile) onSubmit(profile);
  }, [profile, onSubmit]);

  return (
    <View>
      <SettingsSection title={s.calorieGoal.gender} card={false}>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {GENDERS.map((id) => (
            <ChoiceChip
              key={id}
              kind="radio"
              label={s.calorieGoal.genders[id]}
              selected={gender === id}
              onPress={() => setGender(id)}
            />
          ))}
        </View>
      </SettingsSection>

      <View style={styles.fields}>
        {NUMBER_FIELDS.map((field) => (
          <View key={field} style={styles.field}>
            <Text style={styles.fieldLabel}>{s.calorieGoal.fields[field]}</Text>
            <TextInput
              style={[styles.input, invalidField === field && styles.inputError]}
              value={numbers[field]}
              onChangeText={(text) => setNumbers((prev) => ({ ...prev, [field]: text }))}
              onBlur={() => setTouched((prev) => ({ ...prev, [field]: true }))}
              keyboardType={field === 'age' ? 'number-pad' : 'decimal-pad'}
              maxLength={5}
              accessibilityLabel={s.calorieGoal.fields[field]}
            />
          </View>
        ))}
      </View>
      {invalidField && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {invalidField === 'age' && parse(numbers.age) < PROFILE_LIMITS.age.min
            ? s.calorieGoal.underage
            : s.calorieGoal.range(
                s.calorieGoal.fields[invalidField],
                PROFILE_LIMITS[invalidField].min,
                PROFILE_LIMITS[invalidField].max
              )}
        </Text>
      )}

      <SettingsSection title={s.calorieGoal.activity} card={false}>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {ACTIVITY_LEVELS.map((id) => (
            <ChoiceChip
              key={id}
              kind="radio"
              label={s.calorieGoal.activities[id].label}
              selected={activity === id}
              onPress={() => setActivity(id)}
            />
          ))}
        </View>
        {activity && <Text style={styles.hint}>{s.calorieGoal.activities[activity].hint}</Text>}
      </SettingsSection>

      {result && (
        <View style={styles.result} accessible accessibilityLiveRegion="polite">
          <Text style={styles.resultLabel}>{s.calorieGoal.resultLabel}</Text>
          <Text style={styles.resultValue}>{result.target}</Text>
          <Text style={styles.resultUnit}>kcal</Text>
          <Text style={styles.resultNote}>
            {result.underweight
              ? s.calorieGoal.underweight
              : s.calorieGoal.maintenance(result.maintenance)}
          </Text>
        </View>
      )}

      <Text style={styles.disclaimer}>{s.calorieGoal.disclaimer}</Text>

      <AnimatedPressable
        onPress={handleSubmit}
        disabled={!profile}
        style={styles.submit}
        accessibilityLabel={submitLabel}
        accessibilityState={{ disabled: !profile }}
      >
        <Text style={styles.submitText}>{submitLabel}</Text>
      </AnimatedPressable>
    </View>
  );
};

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  fields: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  field: {
    flex: 1,
  },
  fieldLabel: {
    marginLeft: spacing.xs,
    marginBottom: spacing.sm,
    fontFamily: typography.bodyFontBold,
    fontSize: typography.label,
    color: colors.textMuted,
  },
  input: {
    height: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.cardBg,
    textAlign: 'center',
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.subheading,
    color: colors.textPrimary,
  },
  inputError: {
    borderColor: colors.errorText,
  },
  error: {
    marginTop: spacing.sm,
    marginLeft: spacing.xs,
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    color: colors.errorText,
  },
  hint: {
    marginTop: spacing.sm,
    marginLeft: spacing.xs,
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    color: colors.textMuted,
  },
  result: {
    marginTop: spacing.xxl,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: 'center',
  },
  resultLabel: {
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.caption,
    color: colors.plate,
  },
  resultValue: {
    fontFamily: typography.displayFont,
    fontSize: 48,
    lineHeight: 48 * typography.lineHeightTight,
    color: colors.onAccent,
  },
  resultUnit: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.body,
    color: colors.plate,
  },
  resultNote: {
    marginTop: spacing.sm,
    textAlign: 'center',
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    lineHeight: typography.label * typography.lineHeightNormal,
    color: colors.onAccent,
  },
  disclaimer: {
    marginTop: spacing.lg,
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    lineHeight: typography.label * typography.lineHeightNormal,
    color: colors.textMuted,
  },
  submit: {
    marginTop: spacing.xl,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.body,
    color: colors.onAccent,
  },
});

export default CalorieForm;
