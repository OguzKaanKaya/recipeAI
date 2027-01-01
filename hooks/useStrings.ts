import { LANGUAGE_SELECTION_ENABLED, strings, Strings } from '../constants/strings';
import { useSettingsStore } from '../store/settingsStore';
import { Language } from '../types/settings';

const activeStrings = (language: Language): Strings =>
  strings[LANGUAGE_SELECTION_ENABLED ? language : 'tr'];

/** Seçili dilin metinleri; dil değişince bileşen yeniden çizilir. */
export const useStrings = (): Strings =>
  activeStrings(useSettingsStore((state) => state.language));

/** React dışındaki kod (servisler, store'lar) için seçili dilin metinleri. */
export const getStrings = (): Strings => activeStrings(useSettingsStore.getState().language);
