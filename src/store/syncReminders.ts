import dayjs from 'dayjs';

import { appointmentService } from '~/services/appointmentService';
import { reminderService } from '~/services/reminderService';
import { todayIso } from '~/utils/localDate';
import { planReminders } from '~/utils/reminders';

import { getAccountVersion } from './accountVersion';
import { restoreNotification } from './draftReminder';
import { useAuthStore } from './useAuthStore';
import { useDraftStore } from './useDraftStore';
import { useReminderStore } from './useReminderStore';

const DAYS_AHEAD = 60;

let latest = 0;
let queue: Promise<void> = Promise.resolve();

async function sync(request: number): Promise<void> {
  // Um pedido mais novo já está na fila
  if (request !== latest) return;
  const account = getAccountVersion();
  const isSameAccount = () => account === getAccountVersion();
  const permission = await reminderService.getPermission();
  useReminderStore.getState().setPermission(permission);
  if (!useReminderStore.getState().isEnabled || permission !== 'granted' || !useAuthStore.getState().token) {
    await reminderService.cancelAll();
    // O do rascunho saiu junto: quem avisa agora é só o alerta do app
    useDraftStore.getState().setReminder({ hasNotification: false });
    return;
  }
  restoreNotification();
  const appointments = await appointmentService.fetchAppointments({
    from: todayIso(), to: dayjs().add(DAYS_AHEAD, 'day').format('YYYY-MM-DD'), onlyOpen: true,
  });
  if (!isSameAccount() || !useReminderStore.getState().isEnabled) return;
  await reminderService.prepare();
  await reminderService.cancelAppointments();
  for (const reminder of planReminders(appointments, dayjs())) {
    if (!isSameAccount()) break;
    // Um aviso recusado, como o de um horário que acabou de passar, não impede os outros
    await reminderService.schedule(reminder).catch(() => undefined);
  }
  // A conta saiu no meio: nenhum aviso dela pode ficar
  if (!isSameAccount()) await reminderService.cancelAppointments();
}

/** Refaz os avisos a partir da agenda atual. Sem internet, os que já existem continuam. */
export function syncReminders(): Promise<void> {
  const request = ++latest;
  queue = queue.then(() => sync(request)).catch(() => undefined);
  return queue;
}

/** Pede a permissão, se ainda der, e refaz os avisos. */
export async function askForReminders({ isManual }: { isManual: boolean }): Promise<void> {
  try {
    const { isEnabled, hasAsked, markAsked } = useReminderStore.getState();
    if (!isEnabled) return;
    if ((isManual || !hasAsked) && (await reminderService.getPermission()) === 'undetermined') {
      markAsked();
      await reminderService.askPermission();
    }
    await syncReminders();
  } catch {
    // O agendamento já foi salvo. A situação dos avisos aparece em "Mais"
  }
}
