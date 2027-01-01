import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../constants/colors';
import { radius, spacing } from '../../constants/spacing';
import { shadows } from '../../constants/shadows';
import { typography } from '../../constants/typography';

interface Props {
  title: string;
  children: React.ReactNode;
  /** false: içerik kart zemini olmadan gösterilir (ör. seçim çipleri). */
  card?: boolean;
}

/** Başlıklı ayar grubu. */
const SettingsSection = ({ title, children, card = true }: Props) => (
  <View style={styles.section}>
    <Text style={styles.title} accessibilityRole="header">{title}</Text>
    <View style={card ? styles.card : undefined}>{children}</View>
  </View>
);

const styles = StyleSheet.create({
  section: {
    marginTop: spacing.xl,
  },
  title: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.label,
    color: colors.textMuted,
    marginLeft: spacing.xs,
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    ...shadows.soft,
  },
});

export default SettingsSection;
