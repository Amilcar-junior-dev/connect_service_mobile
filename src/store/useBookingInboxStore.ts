import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import dayjs from 'dayjs';

import { bookingInboxService, Inbox } from '~/services/bookingInboxService';

import { getAccountVersion } from './accountVersion';
import { mmkvStorage } from './mmkvStorage';

const DAYS_SHOWN = 30;

interface BookingInboxState extends Inbox {
  /** Os avisos vieram do banco na última busca. */
  isFresh: boolean;
  isLoading: boolean;
  hasLoadError: boolean;
  fetchInbox: () => Promise<void>;
  /** Marca até o aviso mais novo que está na lista. */
  markSeen: () => Promise<void>;
  clearInbox: () => void;
}

const EMPTY = { entries: [], seenAt: null, isFresh: false, isLoading: false, hasLoadError: false };

export const isAfter = (at: string, seenAt: string | null): boolean => seenAt === null || at > seenAt;
const latestOf = (a: string | null, b: string | null): string | null => (a !== null && isAfter(a, b) ? a : b);

export const countNew = ({ entries, seenAt }: Inbox): number => entries.filter(({ at }) => isAfter(at, seenAt)).length;

// Só vale a resposta da busca mais recente
let revision = 0;

export const useBookingInboxStore = create<BookingInboxState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      fetchInbox: async () => {
        const account = getAccountVersion();
        const startedAt = ++revision;
        const isCurrent = () => account === getAccountVersion() && startedAt === revision;
        set({ isLoading: true, hasLoadError: false });
        try {
          const { entries, seenAt } = await bookingInboxService.fetchInbox(dayjs().subtract(DAYS_SHOWN, 'day').toISOString());
          if (!isCurrent()) return;
          // A busca pode ter lido a marca antes de ela mudar
          set({ entries, seenAt: latestOf(seenAt, get().seenAt), isFresh: true, isLoading: false });
        } catch {
          if (isCurrent()) set({ isFresh: false, isLoading: false, hasLoadError: true });
        }
      },
      markSeen: async () => {
        const account = getAccountVersion();
        const newest = get().entries[0]?.at;
        if (!newest || !isAfter(newest, get().seenAt)) return;
        try {
          await bookingInboxService.markSeen(newest);
          if (account === getAccountVersion()) set({ seenAt: latestOf(newest, get().seenAt) });
        } catch {
          // O número continua no sino, e a próxima abertura tenta de novo
        }
      },
      clearInbox: () => {
        revision += 1;
        set(EMPTY);
      },
    }),
    {
      name: 'booking-inbox-storage',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: ({ entries, seenAt }) => ({ entries, seenAt }),
    }
  )
);
