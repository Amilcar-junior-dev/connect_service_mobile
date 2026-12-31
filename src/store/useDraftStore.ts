import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { AppointmentDraft, DraftContent, isExpired, parseDraft } from '~/utils/appointmentDraft';

import { mmkvStorage } from './mmkvStorage';

interface DraftState {
  /** Agendamento novo, preenchido e ainda não salvo. */
  draft: AppointmentDraft | null;
  /** Muda quando o rascunho é descartado: o formulário aberto se esvazia. */
  discards: number;
  /** Nulo quando não há mais nada preenchido. */
  saveContent: (content: DraftContent | null) => void;
  setReminder: (reminder: Partial<Pick<AppointmentDraft, 'remindAt' | 'hasNotification' | 'hasReminded'>>) => void;
  clearDraft: () => void;
}

export const useDraftStore = create<DraftState>()(
  persist(
    (set) => ({
      draft: null,
      discards: 0,
      saveContent: (content) =>
        set(({ draft }) => {
          if (!content) return { draft: null };
          const isSameForm = draft !== null && JSON.stringify(draft.form) === JSON.stringify(content.form);
          return {
            draft: {
              remindAt: null,
              hasNotification: false,
              hasReminded: false,
              ...draft,
              ...content,
              changedAt: isSameForm ? draft.changedAt : Date.now(),
            },
          };
        }),
      setReminder: (reminder) => set(({ draft }) => ({ draft: draft && { ...draft, ...reminder } })),
      clearDraft: () => set(({ discards }) => ({ draft: null, discards: discards + 1 })),
    }),
    {
      name: 'draft-storage',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: ({ draft }) => ({ draft }),
      merge: (saved, current) => {
        const draft = parseDraft((saved as Partial<DraftState> | undefined)?.draft);
        return { ...current, draft: draft && !isExpired(draft, Date.now()) ? draft : null };
      },
    }
  )
);
