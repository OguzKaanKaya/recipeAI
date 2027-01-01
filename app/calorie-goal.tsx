import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { typography } from '../constants/typography';
import CalorieForm from '../components/profile/CalorieForm';
import ChoiceChip from '../components/settings/ChoiceChip';
import SettingsPage from '../components/settings/SettingsPage';
import SettingsSection from '../components/settings/SettingsSection';
import { useStrings } from '../hooks/useStrings';
import { useSettingsStore } from '../store/settingsStore';
import { BodyProfile, CalorieGoal } from '../types/settings';

const GOALS: CalorieGoal[] = ['lose', 'gain'];

/** Ayarlar'dan açılan günlük kalori sayfası: hedefi oluşturur, değiştirir veya kaldırır. */
export default function CalorieGoalScreen() {
  const s = useStrings();
  const router = useRouter();
  const savedGoal = useSettingsStore((state) => state.goal);
  const profile = useSettingsStore((state) => state.profile);
  const finishOnboarding = useSettingsStore((state) => state.finishOnboarding);
  const [goal, setGoal] = useState<CalorieGoal>(savedGoal === 'gain' ? 'gain' : 'lose');

  const handleSubmit = useCallback(
    (next: BodyProfile) => {
      finishOnboarding(goal, next);
      router.back();
    },
    [goal, finishOnboarding, router]
  );
  const handleRemove = useCallback(() => {
    finishOnboarding('recipes', null);
    router.back();
  }, [finishOnboarding, router]);

  return (
    <SettingsPage title={s.settings.calorieGoal}>
      <Text style={styles.intro}>{s.calorieGoal.intro}</Text>
      <SettingsSection title={s.calorieGoal.goal} card={false}>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {GOALS.map((id) => (
            <ChoiceChip
              key={id}
              kind="radio"
              label={s.welcome.goals[id].label}
              selected={goal === id}
              onPress={() => setGoal(id)}
            />
          ))}
        </View>
      </SettingsSection>
      <CalorieForm
        goal={goal}
        initialProfile={profile}
        submitLabel={s.calorieGoal.save}
        onSubmit={handleSubmit}
      />
      {profile && (
        <Pressable
          onPress={handleRemove}
          style={styles.remove}
          accessibilityRole="button"
          accessibilityLabel={s.calorieGoal.remove}
        >
          <Text style={styles.removeText}>{s.calorieGoal.remove}</Text>
        </Pressable>
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: {
    marginTop: spacing.xs,
    fontFamily: typography.bodyFont,
    fontSize: typography.caption,
    lineHeight: typography.caption * typography.lineHeightNormal,
    color: colors.textMuted,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  remove: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  removeText: {
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.caption,
    color: colors.errorText,
  },
});
