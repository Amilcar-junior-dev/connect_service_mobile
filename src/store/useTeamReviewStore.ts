import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { mmkvStorage } from './mmkvStorage';

export type TeamReminder = 'services' | 'owner';

interface TeamReviewState {
  /** Quantos profissionais ativos havia quando o dono tocou em "Já conferi". */
  reviewed: Partial<Record<TeamReminder, number>>;
  markReviewed: (reminder: TeamReminder, activeCount: number) => void;
  clearReviews: () => void;
}

export const useTeamReviewStore = create<TeamReviewState>()(
  persist(
    (set) => ({
      reviewed: {},
      markReviewed: (reminder, activeCount) =>
        set((state) => ({ reviewed: { ...state.reviewed, [reminder]: activeCount } })),
      clearReviews: () => set({ reviewed: {} }),
    }),
    { name: 'team-review-storage', storage: createJSONStorage(() => mmkvStorage) }
  )
);
