import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { radius, spacing } from '../constants/spacing';
import { typography } from '../constants/typography';
import ChoiceChip from '../components/settings/ChoiceChip';
import SettingsPage from '../components/settings/SettingsPage';
import SettingsRow from '../components/settings/SettingsRow';
import SettingsSection from '../components/settings/SettingsSection';
import { useStrings } from '../hooks/useStrings';
import { useSettingsStore } from '../store/settingsStore';
import { AVOID_IDS, DIETS } from '../types/settings';

const SWITCH_TRACK = { false: colors.plate, true: colors.accent };

/** Beslenme tercihleri. Her seçim anında kaydedilir. */
export default function PreferencesScreen() {
  const s = useStrings();
  const settings = useSettingsStore();
  const [draft, setDraft] = useState('');

  const handleAdd = useCallback(() => {
    settings.addDisliked(draft);
    setDraft('');
  }, [draft, settings]);

  return (
    <SettingsPage title={s.settings.preferences}>
      <Text style={styles.intro}>{s.preferences.intro}</Text>

      <SettingsSection title={s.preferences.diet} card={false}>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {DIETS.map((id) => (
            <ChoiceChip
              key={id}
              kind="radio"
              label={s.preferences.diets[id]}
              selected={settings.diet === id}
              onPress={() => settings.setDiet(id)}
            />
          ))}
        </View>
      </SettingsSection>

      <SettingsSection title={s.preferences.avoid} card={false}>
        <View style={styles.chips}>
          {AVOID_IDS.map((id) => (
            <ChoiceChip
              key={id}
              kind="checkbox"
              label={s.preferences.avoids[id]}
              selected={settings.avoid.includes(id)}
              onPress={() => settings.toggleAvoid(id)}
            />
          ))}
        </View>
      </SettingsSection>

      <SettingsSection title={s.preferences.other}>
        <SettingsRow first icon="glass-wine" label={s.preferences.hideAlcohol}>
          <Switch
            value={settings.hideAlcohol}
            onValueChange={settings.setHideAlcohol}
            trackColor={SWITCH_TRACK}
            thumbColor={colors.cardBg}
            accessibilityLabel={s.preferences.hideAlcohol}
          />
        </SettingsRow>
        <SettingsRow icon="fire" label={s.preferences.lowCalorie}>
          <Switch
            value={settings.lowCalorie}
            onValueChange={settings.setLowCalorie}
            trackColor={SWITCH_TRACK}
            thumbColor={colors.cardBg}
            accessibilityLabel={s.preferences.lowCalorie}
          />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title={s.preferences.disliked}>
        <View style={styles.disliked}>
          {settings.disliked.length > 0 && (
            <View style={styles.chips}>
              {settings.disliked.map((name) => (
                <ChoiceChip
                  key={name}
                  kind="remove"
                  label={name}
                  onPress={() => settings.removeDisliked(name)}
                  accessibilityLabel={s.preferences.remove(name)}
                />
              ))}
            </View>
          )}
          <View style={styles.addRow}>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={handleAdd}
              placeholder={s.preferences.dislikedPlaceholder}
              placeholderTextColor={colors.textMuted}
              maxLength={40}
              returnKeyType="done"
              submitBehavior="submit"
              accessibilityLabel={s.preferences.disliked}
            />
            <Pressable
              onPress={handleAdd}
              disabled={!draft.trim()}
              style={[styles.addButton, !draft.trim() && styles.disabled]}
              accessibilityRole="button"
              accessibilityLabel={s.preferences.add}
            >
              <Text style={styles.addText}>{s.preferences.add}</Text>
            </Pressable>
          </View>
        </View>
      </SettingsSection>

      <View style={styles.warning}>
        <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.accent} />
        <Text style={styles.warningText}>{s.preferences.warning}</Text>
      </View>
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
  disliked: {
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    height: 42,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    fontFamily: typography.bodyFont,
    fontSize: typography.bodySmall,
    color: colors.textPrimary,
  },
  addButton: {
    height: 42,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
  addText: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.caption,
    color: colors.onAccent,
  },
  warning: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.plate,
  },
  warningText: {
    flex: 1,
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    lineHeight: typography.label * typography.lineHeightNormal,
    color: colors.textPrimary,
  },
});
