import { useEffect } from 'react';

import { Linking } from 'react-native';

import { reminderService } from '~/services/reminderService';
import { askForReminders, syncReminders } from '~/store/syncReminders';
import { useReminderStore } from '~/store/useReminderStore';
import { toast } from '~/store/useToastStore';

export function useRemindersSectionViewModel(isOpen: boolean) {
  const { isEnabled, permission, setEnabled, setPermission } = useReminderStore();

  useEffect(() => {
    if (isOpen) reminderService.getPermission().then(setPermission, () => undefined);
  }, [isOpen, setPermission]);

  return {
    isEnabled,
    permission,
    turnOn: () => {
      setEnabled(true);
      askForReminders({ isManual: true });
    },
    turnOff: () => {
      setEnabled(false);
      syncReminders();
    },
    openSettings: () => {
      Linking.openSettings().catch(() => toast.error('Não foi possível abrir os ajustes do celular.'));
    },
  };
}
