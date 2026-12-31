import { useEffect } from 'react';

import { AppState } from 'react-native';

import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

import { syncReminders } from '~/store/syncReminders';
import { useAppointmentStore } from '~/store/useAppointmentStore';

/** Mantém os avisos iguais à agenda e abre o agendamento ao tocar em um deles. */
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

  useEffect(() => {
    const id = response?.notification.request.content.data?.appointmentId;
    if (typeof id !== 'string') return;
    Notifications.clearLastNotificationResponse();
    router.navigate({ pathname: '/booking/[id]', params: { id } });
  }, [response]);
}
