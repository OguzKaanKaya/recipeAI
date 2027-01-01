import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { useStrings } from '../../hooks/useStrings';

interface Props {
  title: string;
  children: React.ReactNode;
}

/** Ayarların alt sayfaları için geri butonlu, kaydırılabilir iskelet. */
const SettingsPage = ({ title, children }: Props) => {
  const router = useRouter();
  const s = useStrings();
  const handleBack = useCallback(() => router.back(), [router]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Pressable
          onPress={handleBack}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel={s.common.back}
          hitSlop={8}
        >
          <MaterialCommunityIcons name="chevron-left" size={26} color={colors.accent} />
          <Text style={styles.backText}>{s.settings.title}</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
};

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
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginLeft: -7,
    marginBottom: spacing.md,
  },
  backText: {
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.bodySmall,
    color: colors.textPrimary,
  },
  title: {
    fontFamily: typography.displayFont,
    fontSize: 28,
    lineHeight: 28 * typography.lineHeightTight,
    color: colors.textPrimary,
  },
});

export default SettingsPage;
