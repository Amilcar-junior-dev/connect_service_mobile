import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { AgendaPeriod } from '~/utils/agenda';
import { todayIso } from '~/utils/localDate';

import { mmkvStorage } from './mmkvStorage';

interface AgendaState {
  /** Dia tocado no calendário. */
  selectedDate: string;
  /** Nulo mostra a equipe toda. */
  employeeId: string | null;
  period: AgendaPeriod;
  isValueHidden: boolean;
  selectDate: (date: string) => void;
  selectEmployee: (employeeId: string | null) => void;
  setPeriod: (period: AgendaPeriod) => void;
  toggleValue: () => void;
  resetAgenda: () => void;
}

/** O que está em exibição na Home. */
export const useAgendaStore = create<AgendaState>()(
  persist(
    (set) => ({
      selectedDate: todayIso(),
      employeeId: null,
      period: 'day',
      isValueHidden: false,
      selectDate: (selectedDate) => set({ selectedDate }),
      selectEmployee: (employeeId) => set({ employeeId }),
      setPeriod: (period) => set({ period }),
      toggleValue: () => set((state) => ({ isValueHidden: !state.isValueHidden })),
      resetAgenda: () => set({ selectedDate: todayIso(), employeeId: null, period: 'day', isValueHidden: false }),
    }),
    {
      name: 'agenda-storage',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: ({ period, isValueHidden }) => ({ period, isValueHidden }),
    }
  )
);
