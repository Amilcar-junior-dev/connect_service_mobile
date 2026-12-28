import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

import { act, renderHook } from '@testing-library/react-native';

import { syncReminders } from '~/store/syncReminders';
import { useAppointmentStore } from '~/store/useAppointmentStore';

import { useReminders } from './useReminders';

jest.mock('~/store/syncReminders', () => ({ syncReminders: jest.fn(async () => undefined) }));

it('[TDD-26] sincroniza ao abrir e quando a agenda muda', async () => {
  await renderHook(() => useReminders());
  expect(syncReminders).toHaveBeenCalledTimes(1);
  await act(async () => useAppointmentStore.getState().refresh());
  expect(syncReminders).toHaveBeenCalledTimes(2);
});

it('[TDD-26] tocar no aviso abre o agendamento', async () => {
  const navigate = jest.spyOn(router, 'navigate').mockImplementation(() => undefined);
  jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue({
    notification: { request: { content: { data: { appointmentId: 'a1' } } } },
  } as never);
  await renderHook(() => useReminders());
  expect(navigate).toHaveBeenCalledWith({ pathname: '/booking/[id]', params: { id: 'a1' } });
  expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
});
