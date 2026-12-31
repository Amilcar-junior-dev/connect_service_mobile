import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { Appointment } from '~/models/appointment.model';
import { appointmentService } from '~/services/appointmentService';
import { getMonthRange } from '~/utils/agenda';
import { todayIso } from '~/utils/localDate';

import { getAccountVersion } from './accountVersion';
import { mmkvStorage } from './mmkvStorage';

const MONTHS_KEPT = 3;

interface AppointmentState {
  /** Por mês (AAAA-MM), com as semanas inteiras das pontas. Mês ausente ainda não foi buscado. */
  months: Record<string, Appointment[]>;
  /** Em aberto até hoje, de qualquer mês. */
  openUntilToday: Appointment[];
  isLoading: boolean;
  hasLoadError: boolean;
  /** Aumenta a cada gravação: telas abertas buscam de novo. */
  changes: number;
  /** Busca automática mantém a mensagem de erro até dar certo, para ela não piscar. */
  fetchMonth: (month: string, options?: { isAutomatic?: boolean }) => Promise<void>;
  /** Avisa que algo foi gravado e busca o mês em exibição de novo. */
  refresh: () => Promise<void>;
  clearAppointments: () => void;
}

// Só vale a resposta da busca mais recente
let revision = 0;
let shownMonth: string | null = null;

const EMPTY = { months: {}, openUntilToday: [], isLoading: false, hasLoadError: false };

export const useAppointmentStore = create<AppointmentState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      changes: 0,
      fetchMonth: async (month, { isAutomatic = false } = {}) => {
        const account = getAccountVersion();
        const startedAt = ++revision;
        shownMonth = month;
        set({ isLoading: true, ...(!isAutomatic && { hasLoadError: false }) });
        const isCurrent = () => account === getAccountVersion() && startedAt === revision;
        try {
          const [appointments, openUntilToday] = await Promise.all([
            appointmentService.fetchAppointments(getMonthRange(month)),
            appointmentService.fetchAppointments({ to: todayIso(), onlyOpen: true }),
          ]);
          if (!isCurrent()) return;
          const others = Object.entries(get().months).filter(([key]) => key !== month);
          set({
            months: Object.fromEntries([...others.slice(1 - MONTHS_KEPT), [month, appointments]]),
            openUntilToday,
            isLoading: false,
            hasLoadError: false,
          });
        } catch {
          if (isCurrent()) set({ isLoading: false, hasLoadError: true });
        }
      },
      refresh: async () => {
        // Os outros meses podem ter mudado também: serão buscados quando aparecerem
        set(({ changes, months }) => ({
          changes: changes + 1,
          months: Object.fromEntries(Object.entries(months).filter(([month]) => month === shownMonth)),
        }));
        await get().fetchMonth(shownMonth ?? todayIso().slice(0, 7));
      },
      clearAppointments: () => {
        shownMonth = null;
        set(EMPTY);
      },
    }),
    {
      name: 'appointment-storage',
      storage: createJSONStorage(() => mmkvStorage),
      // A versão 0 guardava agendamentos que só existiam no aparelho
      version: 1,
      migrate: () => ({ months: {}, openUntilToday: [] }),
      partialize: ({ months, openUntilToday }) => ({ months, openUntilToday }),
    }
  )
);
