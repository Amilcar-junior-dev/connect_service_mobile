import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { AppointmentStatus } from '~/models/appointment.model';
import { AgendaPeriod } from '~/utils/agenda';
import { AppointmentOrigin } from '~/utils/agendaFilter';
import { todayIso } from '~/utils/localDate';

import { mmkvStorage } from './mmkvStorage';

interface AgendaState {
  /** Dia tocado no calendário. */
  selectedDate: string;
  /** Nulo mostra a equipe toda. */
  employeeId: string | null;
  /** Situações mostradas. Vazio mostra todas. */
  statuses: AppointmentStatus[];
  origin: AppointmentOrigin | null;
  /** Semanas pedidas além da do dia tocado. */
  extraWeeks: number;
  openDays: string[];
  period: AgendaPeriod;
  isValueHidden: boolean;
  selectDate: (date: string) => void;
  selectEmployee: (employeeId: string | null) => void;
  toggleStatus: (status: AppointmentStatus) => void;
  toggleOrigin: (origin: AppointmentOrigin) => void;
  clearFilters: () => void;
  showNextWeek: () => void;
  toggleDay: (date: string) => void;
  setPeriod: (period: AgendaPeriod) => void;
  toggleValue: () => void;
  resetAgenda: () => void;
}

const NO_FILTERS = { employeeId: null, statuses: [], origin: null };
const showDay = (date: string) => ({ selectedDate: date, extraWeeks: 0, openDays: [date] });

/** Tira o item se já estiver na lista; senão, acrescenta. */
const toggle = <Item>(list: Item[], item: Item): Item[] =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

/** O que está em exibição na Home. */
export const useAgendaStore = create<AgendaState>()(
  persist(
    (set) => ({
      ...showDay(todayIso()),
      ...NO_FILTERS,
      period: 'day',
      isValueHidden: false,
      selectDate: (date) => set(showDay(date)),
      selectEmployee: (employeeId) => set({ employeeId }),
      toggleStatus: (status) => set(({ statuses }) => ({ statuses: toggle(statuses, status) })),
      toggleOrigin: (origin) => set((state) => ({ origin: state.origin === origin ? null : origin })),
      clearFilters: () => set(NO_FILTERS),
      showNextWeek: () => set(({ extraWeeks }) => ({ extraWeeks: extraWeeks + 1 })),
      toggleDay: (date) => set(({ openDays }) => ({ openDays: toggle(openDays, date) })),
      setPeriod: (period) => set({ period }),
      toggleValue: () => set((state) => ({ isValueHidden: !state.isValueHidden })),
      resetAgenda: () => set({ ...showDay(todayIso()), ...NO_FILTERS, period: 'day', isValueHidden: false }),
    }),
    {
      name: 'agenda-storage',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: ({ period, isValueHidden }) => ({ period, isValueHidden }),
    }
  )
);
