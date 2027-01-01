import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { typography } from '../constants/typography';
import SettingsPage from '../components/settings/SettingsPage';
import { useStrings } from '../hooks/useStrings';

/** Hangi verinin nerede tutulduğunu anlatır. Veri akışı değişince metni güncelleyin. */
export default function PrivacyScreen() {
  const s = useStrings();

  return (
    <SettingsPage title={s.privacy.title}>
      {s.privacy.sections.map(({ heading, body }) => (
        <View key={heading} style={styles.section}>
          <Text style={styles.heading} accessibilityRole="header">{heading}</Text>
          <Text style={styles.body}>{body}</Text>
        </View>
      ))}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: spacing.xl,
  },
  heading: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.body,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  body: {
    fontFamily: typography.bodyFont,
    fontSize: typography.bodySmall,
    lineHeight: typography.bodySmall * typography.lineHeightNormal,
    color: colors.textSecondary,
  },
});
