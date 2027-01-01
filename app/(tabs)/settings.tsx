import React, { useCallback } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { FEEDBACK_EMAIL } from '../../constants/links';
import { radius, spacing } from '../../constants/spacing';
import { LANGUAGE_SELECTION_ENABLED } from '../../constants/strings';
import { typography } from '../../constants/typography';
import SettingsRow from '../../components/settings/SettingsRow';
import SettingsSection from '../../components/settings/SettingsSection';
import { useStrings } from '../../hooks/useStrings';
import { MAX_SERVINGS, MIN_SERVINGS, useSettingsStore } from '../../store/settingsStore';
import { Language } from '../../types/settings';
import { calculateCalorieTarget } from '../../utils/calorieTarget';

const LANGUAGES: { id: Language; label: string }[] = [
  { id: 'tr', label: 'Türkçe' },
  { id: 'en', label: 'English' },
];

/** Ayarlar ekranı: beslenme, dil ve destek satırları. */
export default function SettingsScreen() {
  const router = useRouter();
  const s = useStrings();
  const language = useSettingsStore((state) => state.language);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  const servings = useSettingsStore((state) => state.servings);
  const setServings = useSettingsStore((state) => state.setServings);
  const diet = useSettingsStore((state) => state.diet);

  const goal = useSettingsStore((state) => state.goal);
  const profile = useSettingsStore((state) => state.profile);
  const calorieTarget =
    profile && goal && goal !== 'recipes' ? calculateCalorieTarget(profile, goal).target : null;

  const handleFeedback = useCallback(() => {
    Linking.openURL(`mailto:${FEEDBACK_EMAIL}?subject=RecipeAI`).catch(() =>
      Alert.alert(s.common.error, s.settings.feedbackError(FEEDBACK_EMAIL))
    );
  }, [s]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title} accessibilityRole="header">{s.settings.title}</Text>

        <SettingsSection title={s.settings.nutrition}>
          <SettingsRow
            first
            icon="fire"
            label={s.settings.calorieGoal}
            value={calorieTarget ? `${calorieTarget} kcal` : s.settings.calorieGoalEmpty}
            onPress={() => router.push('/calorie-goal')}
          />
          <SettingsRow
            icon="food-apple-outline"
            label={s.settings.preferences}
            value={s.preferences.diets[diet]}
            onPress={() => router.push('/preferences')}
          />
          <SettingsRow icon="account-group-outline" label={s.settings.servings}>
            <View style={styles.stepper}>
              <Pressable
                onPress={() => setServings(servings - 1)}
                disabled={servings <= MIN_SERVINGS}
                style={[styles.stepButton, servings <= MIN_SERVINGS && styles.disabled]}
                accessibilityRole="button"
                accessibilityLabel={s.settings.decrease}
                hitSlop={6}
              >
                <MaterialCommunityIcons name="minus" size={18} color={colors.accent} />
              </Pressable>
              <Text style={styles.stepValue}>{s.settings.servingsValue(servings)}</Text>
              <Pressable
                onPress={() => setServings(servings + 1)}
                disabled={servings >= MAX_SERVINGS}
                style={[styles.stepButton, servings >= MAX_SERVINGS && styles.disabled]}
                accessibilityRole="button"
                accessibilityLabel={s.settings.increase}
                hitSlop={6}
              >
                <MaterialCommunityIcons name="plus" size={18} color={colors.accent} />
              </Pressable>
            </View>
          </SettingsRow>
        </SettingsSection>

        {LANGUAGE_SELECTION_ENABLED && (
          <>
            <SettingsSection title={s.settings.app}>
              <SettingsRow first icon="translate" label={s.settings.language}>
                <View style={styles.segment} accessibilityRole="radiogroup">
                  {LANGUAGES.map(({ id, label }) => (
                    <Pressable
                      key={id}
                      onPress={() => setLanguage(id)}
                      style={[styles.segmentItem, language === id && styles.segmentActive]}
                      accessibilityRole="radio"
                      accessibilityLabel={label}
                      accessibilityState={{ checked: language === id }}
                    >
                      <Text style={[styles.segmentText, language === id && styles.segmentTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </SettingsRow>
            </SettingsSection>
            {language === 'en' && <Text style={styles.note}>{s.settings.libraryNote}</Text>}
          </>
        )}

        <SettingsSection title={s.settings.support}>
          {FEEDBACK_EMAIL !== '' && (
            <SettingsRow
              first
              icon="message-text-outline"
              label={s.settings.feedback}
              onPress={handleFeedback}
            />
          )}
          <SettingsRow
            first={FEEDBACK_EMAIL === ''}
            icon="shield-check-outline"
            label={s.settings.privacy}
            onPress={() => router.push('/privacy')}
          />
          <SettingsRow
            icon="information-outline"
            label={s.settings.about}
            value={Constants.expoConfig?.version}
            onPress={() => router.push('/about')}
          />
        </SettingsSection>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xxl,
    paddingBottom: 120,
  },
  title: {
    fontFamily: typography.displayFont,
    fontSize: typography.heading1,
    color: colors.textPrimary,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.plate,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
  stepValue: {
    minWidth: 44,
    textAlign: 'center',
    fontFamily: typography.bodyFontBold,
    fontSize: typography.caption,
    color: colors.textPrimary,
  },
  segment: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.plate,
  },
  segmentItem: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  segmentActive: {
    backgroundColor: colors.accent,
  },
  segmentText: {
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.label,
    color: colors.textPrimary,
  },
  segmentTextActive: {
    color: colors.onAccent,
  },
  note: {
    marginTop: spacing.sm,
    marginHorizontal: spacing.xs,
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    color: colors.textMuted,
  },
});
