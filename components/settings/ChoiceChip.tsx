import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { radius, spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';

interface Props {
  label: string;
  selected?: boolean;
  onPress: () => void;
  /** `radio`: tek seçim, `checkbox`: çoklu seçim, `remove`: çarpıyla silinen öğe. */
  kind: 'radio' | 'checkbox' | 'remove';
  accessibilityLabel?: string;
}

/** Ayarlardaki seçim çipi. */
const ChoiceChip = ({ label, selected = false, onPress, kind, accessibilityLabel }: Props) => (
  <Pressable
    onPress={onPress}
    style={[styles.chip, selected && styles.selected]}
    accessibilityRole={kind === 'remove' ? 'button' : kind}
    accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={kind === 'remove' ? undefined : { checked: selected }}
    hitSlop={4}
  >
    {selected && <MaterialCommunityIcons name="check" size={15} color={colors.onAccent} />}
    <Text style={[styles.text, selected && styles.selectedText]}>{label}</Text>
    {kind === 'remove' && (
      <MaterialCommunityIcons name="close" size={15} color={colors.textMuted} />
    )}
  </Pressable>
);

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.cardBg,
  },
  selected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  text: {
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.caption,
    color: colors.textPrimary,
  },
  selectedText: {
    color: colors.onAccent,
  },
});

export default ChoiceChip;
