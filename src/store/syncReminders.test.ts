import * as Notifications from 'expo-notifications';

import dayjs from 'dayjs';

import { Appointment } from '~/models/appointment.model';
import { appointmentService } from '~/services/appointmentService';
import { MAX_REMINDERS } from '~/utils/reminders';
import { booking } from '~/utils/testing/appointmentFixtures';

import { bumpAccountVersion } from './accountVersion';
import { askForReminders, syncReminders } from './syncReminders';
import { useAuthStore } from './useAuthStore';
import { useReminderStore } from './useReminderStore';

jest.mock('~/services/appointmentService', () => ({ appointmentService: { fetchAppointments: jest.fn() } }));

const fetchAll = jest.mocked(appointmentService.fetchAppointments);
const schedule = jest.mocked(Notifications.scheduleNotificationAsync);
const cancelAll = jest.mocked(Notifications.cancelAllScheduledNotificationsAsync);
const cancelOne = jest.mocked(Notifications.cancelScheduledNotificationAsync);
const allow = (granted: boolean, canAskAgain = true) =>
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted, canAskAgain } as never);

const inMinutes = (minutes: number, extra: Partial<Appointment> = {}): Appointment => {
  const start = dayjs().add(minutes, 'minute');
  return { ...booking, appointment_date: start.format('YYYY-MM-DD'), start_time: start.format('HH:mm'), ...extra };
};
const scheduledIds = () => schedule.mock.calls.map(([{ identifier }]) => identifier);

beforeEach(() => {
  useAuthStore.setState({ token: 'token-a' });
  useReminderStore.setState({ isEnabled: true, permission: 'undetermined', hasAsked: false });
  allow(true);
  fetchAll.mockResolvedValue([]);
});

it('[TDD-26] avisa 15 minutos antes, só dos próximos em aberto', async () => {
  const next = inMinutes(120);
  fetchAll.mockResolvedValue([
    next,
    inMinutes(5, { id: 'perto' }),
    inMinutes(240, { id: 'cancelado', status: 'canceled' }),
  ]);
  await syncReminders();
  expect(scheduledIds()).toEqual(['appointment-a1']);
  const [{ content, trigger }] = schedule.mock.calls[0];
  expect(content).toMatchObject({
    title: `Ana às ${next.start_time}`, body: 'Corte, com Bruno', data: { appointmentId: 'a1' },
  });
  expect((trigger as { date: Date }).date).toEqual(
    dayjs(`${next.appointment_date}T${next.start_time}`).subtract(15, 'minute').toDate()
  );
});

it('[TDD-26] refaz os avisos quando a agenda muda', async () => {
  fetchAll.mockResolvedValueOnce([inMinutes(120)]);
  await syncReminders();
  fetchAll.mockResolvedValueOnce([inMinutes(180, { id: 'a2' })]);
  jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockResolvedValueOnce(
    [{ identifier: 'appointment-a1' }, { identifier: 'draft' }] as never
  );
  await syncReminders();
  // Apaga os antigos antes de criar os novos, sem tocar no aviso do rascunho
  expect(cancelOne.mock.calls).toEqual([['appointment-a1']]);
  expect(cancelAll).not.toHaveBeenCalled();
  expect(cancelOne.mock.invocationCallOrder[0]).toBeLessThan(schedule.mock.invocationCallOrder[1]);
  expect(scheduledIds()).toEqual(['appointment-a1', 'appointment-a2']);
});

it('[TDD-26] respeita o limite do iPhone, ficando com os mais próximos', async () => {
  const many = Array.from({ length: 80 }, (_, index) => inMinutes(1000 - index * 10, { id: String(index) }));
  fetchAll.mockResolvedValue(many);
  await syncReminders();
  expect(schedule).toHaveBeenCalledTimes(MAX_REMINDERS);
  expect(scheduledIds()[0]).toBe('appointment-79');
});

it.each([
  ['desligado', () => useReminderStore.setState({ isEnabled: false })],
  ['sem permissão', () => allow(false, false)],
  ['sem conta', () => useAuthStore.setState({ token: null })],
])('[TDD-26] %s apaga os avisos e não cria nenhum', async (_name, change) => {
  change();
  fetchAll.mockResolvedValue([inMinutes(120)]);
  await syncReminders();
  expect(cancelAll).toHaveBeenCalled();
  expect(schedule).not.toHaveBeenCalled();
});

it('[TDD-26] sem internet, os avisos que já existem continuam', async () => {
  fetchAll.mockRejectedValue(new Error('sem rede'));
  await syncReminders();
  expect(cancelAll).not.toHaveBeenCalled();
  expect(cancelOne).not.toHaveBeenCalled();
});

it('[TDD-26] conta trocada durante a busca não deixa avisos da anterior', async () => {
  fetchAll.mockImplementation(async () => {
    bumpAccountVersion();
    return [inMinutes(120)];
  });
  await syncReminders();
  expect(schedule).not.toHaveBeenCalled();
});

it('[TDD-26] sair da conta apaga os avisos, inclusive os que já apareceram', async () => {
  await useAuthStore.getState().logout();
  await syncReminders();
  expect(cancelAll).toHaveBeenCalled();
  expect(Notifications.dismissAllNotificationsAsync).toHaveBeenCalled();
});

it('[TDD-26] um aviso recusado não impede os seguintes', async () => {
  fetchAll.mockResolvedValue([inMinutes(60), inMinutes(120, { id: 'a2' })]);
  schedule.mockRejectedValueOnce(new Error('horário passou'));
  await syncReminders();
  expect(scheduledIds()).toEqual(['appointment-a1', 'appointment-a2']);
});

it('[TDD-26] pede a permissão sozinho uma vez; depois, só pelo botão', async () => {
  allow(false, true);
  await askForReminders({ isManual: false });
  await askForReminders({ isManual: false });
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  await askForReminders({ isManual: true });
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(2);
  allow(false, false);
  await askForReminders({ isManual: true });
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(2);
});
