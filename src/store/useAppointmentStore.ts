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
  fetchMonths: (months: string[], options?: { isAutomatic?: boolean }) => Promise<void>;
  /** Avisa que algo foi gravado e busca os meses em exibição de novo. */
  refresh: () => Promise<void>;
  clearAppointments: () => void;
}

// Só vale a resposta da busca mais recente
let revision = 0;
let shownMonths: string[] = [];

const EMPTY = { months: {}, openUntilToday: [], isLoading: false, hasLoadError: false };

export const useAppointmentStore = create<AppointmentState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      changes: 0,
      fetchMonths: async (wanted, { isAutomatic = false } = {}) => {
        const account = getAccountVersion();
        const startedAt = ++revision;
        shownMonths = wanted;
        set({ isLoading: true, ...(!isAutomatic && { hasLoadError: false }) });
        const isCurrent = () => account === getAccountVersion() && startedAt === revision;
        const [open, ...answers] = await Promise.allSettled([
          appointmentService.fetchAppointments({ to: todayIso(), onlyOpen: true }),
          ...wanted.map((month) => appointmentService.fetchAppointments(getMonthRange(month))),
        ]);
        if (!isCurrent()) return;
        // O mês que falhou continua com o que já estava salvo
        const found = wanted.flatMap((month, index) => {
          const answer = answers[index];
          return answer.status === 'fulfilled' ? [[month, answer.value] as const] : [];
        });
        const others = Object.entries(get().months).filter(([key]) => !found.some(([month]) => month === key));
        const room = Math.max(MONTHS_KEPT, wanted.length) - found.length;
        set({
          months: Object.fromEntries([...(room > 0 ? others.slice(-room) : []), ...found]),
          ...(open.status === 'fulfilled' && { openUntilToday: open.value }),
          isLoading: false,
          hasLoadError: [open, ...answers].some(({ status }) => status === 'rejected'),
        });
      },
      refresh: async () => {
        // Os outros meses podem ter mudado também: serão buscados quando aparecerem
        set(({ changes, months }) => ({
          changes: changes + 1,
          months: Object.fromEntries(Object.entries(months).filter(([month]) => shownMonths.includes(month))),
        }));
        await get().fetchMonths(shownMonths.length > 0 ? shownMonths : [todayIso().slice(0, 7)]);
      },
      clearAppointments: () => {
        shownMonths = [];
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
