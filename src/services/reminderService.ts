import { Platform } from 'react-native';

import * as Notifications from 'expo-notifications';

const CHANNEL = 'agenda';
const DRAFT_CHANNEL = 'rascunho';
const APPOINTMENT_PREFIX = 'appointment-';
const DRAFT_ID = 'draft';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

export interface Reminder {
  appointmentId: string;
  title: string;
  body: string;
  date: Date;
}

// Com o app aberto, o aviso do atendimento também aparece. O do rascunho não: o próprio app mostra um alerta
Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => {
    const isShown = request.identifier !== DRAFT_ID;
    return { shouldShowBanner: isShown, shouldShowList: isShown, shouldPlaySound: isShown, shouldSetBadge: false };
  },
});

const toPermission = ({ granted, canAskAgain }: Notifications.NotificationPermissionsStatus): ReminderPermission => {
  if (granted) return 'granted';
  return canAskAgain ? 'undetermined' : 'denied';
};

/** Avisos gerados no próprio aparelho, sem servidor. */
export const reminderService = {
  async getPermission(): Promise<ReminderPermission> {
    return toPermission(await Notifications.getPermissionsAsync());
  },

  async askPermission(): Promise<ReminderPermission> {
    // O Android só mostra o pedido depois de existir um canal
    await reminderService.prepare();
    return toPermission(await Notifications.requestPermissionsAsync());
  },

  async prepare(): Promise<void> {
    if (Platform.OS !== 'android') return;
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Próximos atendimentos',
      importance: Notifications.AndroidImportance.HIGH,
    });
  },

  async cancelAll(): Promise<void> {
    await Notifications.cancelAllScheduledNotificationsAsync();
  },

  /** Só os dos atendimentos: o do rascunho continua marcado. */
  async cancelAppointments(): Promise<void> {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter(({ identifier }) => identifier.startsWith(APPOINTMENT_PREFIX))
        .map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier))
    );
  },

  /** Aparece na tela bloqueada: sem som e sem o nome do cliente. */
  async scheduleDraft(date: Date): Promise<void> {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(DRAFT_CHANNEL, {
        name: 'Agendamento não salvo',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: null,
      });
    }
    await Notifications.scheduleNotificationAsync({
      identifier: DRAFT_ID,
      content: {
        title: 'Agendamento não salvo',
        body: 'Você começou um agendamento e não salvou. O horário ainda não está reservado.',
        sound: false,
        data: { isDraft: true },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: DRAFT_CHANNEL },
    });
  },

  /** O marcado e o que já apareceu. */
  async cancelDraft(): Promise<void> {
    await Notifications.cancelScheduledNotificationAsync(DRAFT_ID);
    await Notifications.dismissNotificationAsync(DRAFT_ID);
  },

  /** Ao sair da conta: também tira os que já apareceram, que mostram o nome do cliente. */
  async clear(): Promise<void> {
    await reminderService.cancelAll();
    await Notifications.dismissAllNotificationsAsync();
    Notifications.clearLastNotificationResponse();
  },

  async schedule({ appointmentId, title, body, date }: Reminder): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      // O mesmo identificador substitui o aviso anterior do agendamento
      identifier: `${APPOINTMENT_PREFIX}${appointmentId}`,
      content: { title, body, sound: true, data: { appointmentId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  },
};
