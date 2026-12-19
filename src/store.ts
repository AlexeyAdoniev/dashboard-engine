import { createStore } from 'zustand/vanilla';

/** Locale is optional UI state; fetched records never enter this store. */
export interface DashboardUiState {
  locale: string | undefined;
  setLocale: (locale: string | undefined) => void;
}
export function createDashboardStore(locale?: string) {
  return createStore<DashboardUiState>()(set => ({
    locale,
    setLocale: nextLocale => set({ locale: nextLocale }),
  }));
}
export type DashboardStore = ReturnType<typeof createDashboardStore>;
