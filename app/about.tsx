import React, { useCallback } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';
import Constants from 'expo-constants';
import { colors } from '../constants/colors';
import { MEALDB_URL } from '../constants/links';
import { spacing } from '../constants/spacing';
import { typography } from '../constants/typography';
import SettingsPage from '../components/settings/SettingsPage';
import SettingsRow from '../components/settings/SettingsRow';
import SettingsSection from '../components/settings/SettingsSection';
import { useStrings } from '../hooks/useStrings';

/** Uygulama bilgisi ve zorunlu kaynak belirtimi (TheMealDB). */
export default function AboutScreen() {
  const s = useStrings();
  const openMealdb = useCallback(() => {
    Linking.openURL(MEALDB_URL).catch(() => undefined);
  }, []);

  return (
    <SettingsPage title={s.about.title}>
      <Text style={styles.text}>{s.about.description}</Text>

      <SettingsSection title="RecipeAI">
        <SettingsRow
          first
          icon="information-outline"
          label={s.about.version}
          value={Constants.expoConfig?.version}
        />
      </SettingsSection>

      <SettingsSection title={s.about.sources}>
        <SettingsRow first icon="silverware-fork-knife" label={s.about.mealdb} onPress={openMealdb} />
        <SettingsRow icon="creation" label={s.about.gemini} />
      </SettingsSection>

      <Text style={styles.text}>{s.about.estimates}</Text>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  text: {
    marginTop: spacing.md,
    fontFamily: typography.bodyFont,
    fontSize: typography.bodySmall,
    lineHeight: typography.bodySmall * typography.lineHeightNormal,
    color: colors.textSecondary,
  },
});
