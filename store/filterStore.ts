import { create } from 'zustand';
import { FilterId } from '../types/settings';

interface FilterStore {
  selectedFilters: FilterId[];
  toggleFilter: (id: FilterId) => void;
  clearFilters: () => void;
}

export const useFilterStore = create<FilterStore>((set) => ({
  selectedFilters: [],

  toggleFilter: (id) =>
    set((state) => ({
      selectedFilters: state.selectedFilters.includes(id)
        ? state.selectedFilters.filter((f) => f !== id)
        : [...state.selectedFilters, id],
    })),

  clearFilters: () => set({ selectedFilters: [] }),
}));
