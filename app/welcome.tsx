import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { radius, spacing } from '../constants/spacing';
import { shadows } from '../constants/shadows';
import { LANGUAGE_SELECTION_ENABLED } from '../constants/strings';
import { typography } from '../constants/typography';
import CalorieForm from '../components/profile/CalorieForm';
import AnimatedPressable from '../components/shared/AnimatedPressable';
import { useStrings } from '../hooks/useStrings';
import { useSettingsStore } from '../store/settingsStore';
import { BodyProfile, CalorieGoal, Goal } from '../types/settings';

const GOALS: { id: Goal; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { id: 'lose', icon: 'trending-down' },
  { id: 'gain', icon: 'trending-up' },
  { id: 'recipes', icon: 'silverware-fork-knife' },
];

/**
 * İlk açılış: amaç sorusu, gerekiyorsa beden bilgisi formu.
 * Tamamlanınca `onboarded` değişir ve kök layout sekmelere geçer.
 */
export default function WelcomeScreen() {
  const s = useStrings();
  const language = useSettingsStore((state) => state.language);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  const finishOnboarding = useSettingsStore((state) => state.finishOnboarding);
  const [goal, setGoal] = useState<CalorieGoal | null>(null);

  const handleGoal = useCallback(
    (id: Goal) => (id === 'recipes' ? finishOnboarding('recipes', null) : setGoal(id)),
    [finishOnboarding]
  );
  const handleSkip = useCallback(() => finishOnboarding('recipes', null), [finishOnboarding]);
  const handleBack = useCallback(() => setGoal(null), []);
  const handleSubmit = useCallback(
    (profile: BodyProfile) => {
      if (goal) finishOnboarding(goal, profile);
    },
    [goal, finishOnboarding]
  );

  // Android geri tuşu formdan amaç sorusuna döner.
  useEffect(() => {
    if (!goal) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setGoal(null);
      return true;
    });
    return () => sub.remove();
  }, [goal]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        key={goal ? 'form' : 'goal'}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View style={styles.topRow}>
          {goal ? (
            <Pressable
              onPress={handleBack}
              style={styles.back}
              accessibilityRole="button"
              accessibilityLabel={s.common.back}
              hitSlop={8}
            >
              <MaterialCommunityIcons name="chevron-left" size={26} color={colors.accent} />
              <Text style={styles.link}>{s.common.back}</Text>
            </Pressable>
          ) : (
            <View />
          )}
          {(goal || LANGUAGE_SELECTION_ENABLED) && (
            <Pressable
              onPress={goal ? handleSkip : () => setLanguage(language === 'tr' ? 'en' : 'tr')}
              accessibilityRole="button"
              accessibilityLabel={goal ? s.welcome.skip : s.welcome.otherLanguage}
              hitSlop={8}
            >
              <Text style={styles.link}>{goal ? s.welcome.skip : s.welcome.otherLanguage}</Text>
            </Pressable>
          )}
        </View>

        {goal ? (
          <>
            <Text style={styles.title} accessibilityRole="header">{s.welcome.formTitle}</Text>
            <Text style={styles.subtitle}>{s.welcome.formText}</Text>
            <CalorieForm
              goal={goal}
              initialProfile={null}
              submitLabel={s.welcome.start}
              onSubmit={handleSubmit}
            />
          </>
        ) : (
          <>
            <Image
              source={require('../assets/brand/icon.png')}
              style={styles.logo}
              accessibilityIgnoresInvertColors
            />
            <Text style={styles.title} accessibilityRole="header">{s.welcome.title}</Text>
            <Text style={styles.subtitle}>{s.welcome.text}</Text>
            <View style={styles.goals}>
              {GOALS.map(({ id, icon }) => (
                <AnimatedPressable
                  key={id}
                  onPress={() => handleGoal(id)}
                  style={styles.goal}
                  accessibilityLabel={`${s.welcome.goals[id].label}. ${s.welcome.goals[id].hint}`}
                >
                  <View style={styles.goalIcon}>
                    <MaterialCommunityIcons name={icon} size={24} color={colors.accent} />
                  </View>
                  <View style={styles.goalText}>
                    <Text style={styles.goalLabel}>{s.welcome.goals[id].label}</Text>
                    <Text style={styles.goalHint}>{s.welcome.goals[id].hint}</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
                </AnimatedPressable>
              ))}
            </View>
          </>
        )}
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
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
    marginBottom: spacing.lg,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: -7,
  },
  link: {
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.bodySmall,
    color: colors.textPrimary,
  },
  logo: {
    width: 84,
    height: 84,
    borderRadius: radius.cardInner,
    marginTop: spacing.xxl,
    marginBottom: spacing.xxl,
  },
  title: {
    fontFamily: typography.displayFont,
    fontSize: typography.heading1,
    lineHeight: typography.heading1 * typography.lineHeightTight,
    color: colors.textPrimary,
  },
  subtitle: {
    marginTop: spacing.sm,
    fontFamily: typography.bodyFont,
    fontSize: typography.bodySmall,
    lineHeight: typography.bodySmall * typography.lineHeightNormal,
    color: colors.textSecondary,
  },
  goals: {
    marginTop: spacing.xxl,
    gap: spacing.md,
  },
  goal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.cardBg,
    ...shadows.soft,
  },
  goalIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.plate,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalText: {
    flex: 1,
  },
  goalLabel: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.body,
    color: colors.textPrimary,
  },
  goalHint: {
    marginTop: 2,
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    color: colors.textMuted,
  },
});
