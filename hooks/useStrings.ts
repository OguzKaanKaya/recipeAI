import { strings, Strings } from '../constants/strings';
import { useSettingsStore } from '../store/settingsStore';

/** Seçili dilin metinleri; dil değişince bileşen yeniden çizilir. */
export const useStrings = (): Strings => strings[useSettingsStore((state) => state.language)];

/** React dışındaki kod (servisler, store'lar) için seçili dilin metinleri. */
export const getStrings = (): Strings => strings[useSettingsStore.getState().language];
