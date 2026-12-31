import { useEffect } from 'react';

import { AppState } from 'react-native';

import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

import { openDraft, watchDraft } from '~/store/draftReminder';
import { syncReminders } from '~/store/syncReminders';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useModalStore } from '~/store/useModalStore';

/** Mantém os avisos iguais à agenda e o do rascunho, e abre o que foi tocado. */
export function useReminders() {
  const changes = useAppointmentStore((state) => state.changes);
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    syncReminders();
  }, [changes]);

  // Outro aparelho pode ter mudado a agenda enquanto este estava fechado
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncReminders();
    });
    return () => subscription.remove();
  }, []);

  useEffect(watchDraft, []);

  useEffect(() => {
    const { appointmentId: id, isDraft } = response?.notification.request.content.data ?? {};
    if (isDraft === true) {
      Notifications.clearLastNotificationResponse();
      openDraft();
      return;
    }
    if (typeof id !== 'string') return;
    Notifications.clearLastNotificationResponse();
    // Uma janela aberta cobriria os detalhes
    useModalStore.getState().closeModal();
    router.navigate({ pathname: '/booking/[id]', params: { id } });
  }, [response]);
}
