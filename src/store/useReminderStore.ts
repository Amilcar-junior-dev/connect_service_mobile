import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { ReminderPermission } from '~/services/reminderService';

import { mmkvStorage } from './mmkvStorage';

interface ReminderState {
  /** Escolha deste aparelho. Continua ao sair da conta. */
  isEnabled: boolean;
  permission: ReminderPermission;
  /** O pedido automático acontece uma vez só. Depois, pelo botão em "Mais". */
  hasAsked: boolean;
  setEnabled: (isEnabled: boolean) => void;
  setPermission: (permission: ReminderPermission) => void;
  markAsked: () => void;
}

export const useReminderStore = create<ReminderState>()(
  persist(
    (set) => ({
      isEnabled: true,
      permission: 'undetermined',
      hasAsked: false,
      setEnabled: (isEnabled) => set({ isEnabled }),
      setPermission: (permission) => set({ permission }),
      markAsked: () => set({ hasAsked: true }),
    }),
    {
      name: 'reminder-storage',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: ({ isEnabled, hasAsked }) => ({ isEnabled, hasAsked }),
    }
  )
);
