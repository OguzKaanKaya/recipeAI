import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';

interface Props {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  /** Sağdaki kontrol (anahtar, sayaç...). Verilirse ok simgesi gösterilmez. */
  children?: React.ReactNode;
  first?: boolean;
}

/** Ayar satırı: simge, ad ve sağda değer ya da kontrol. */
const SettingsRow = ({ icon, label, value, onPress, children, first = false }: Props) => {
  const content = (
    <>
      <View style={styles.icon}>
        <MaterialCommunityIcons name={icon} size={20} color={colors.accent} />
      </View>
      <Text style={styles.label}>{label}</Text>
      {children ?? (
        <>
          {value && <Text style={styles.value} numberOfLines={1}>{value}</Text>}
          {onPress && (
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
          )}
        </>
      )}
    </>
  );
  const rowStyle = [styles.row, !first && styles.border];

  if (!onPress) return <View style={rowStyle}>{content}</View>;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [rowStyle, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
    >
      {content}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.sm,
  },
  border: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  pressed: {
    opacity: 0.6,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.plate,
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    flex: 1,
    fontFamily: typography.bodyFontMedium,
    fontSize: typography.bodySmall,
    color: colors.textPrimary,
  },
  value: {
    maxWidth: '40%',
    fontFamily: typography.bodyFont,
    fontSize: typography.caption,
    color: colors.textMuted,
  },
});

export default SettingsRow;
