import { Platform } from 'react-native';

import * as Notifications from 'expo-notifications';

const CHANNEL = 'agenda';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

export interface Reminder {
  appointmentId: string;
  title: string;
  body: string;
  date: Date;
}

// Com o app aberto, o aviso também aparece
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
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

  /** Ao sair da conta: também tira os que já apareceram, que mostram o nome do cliente. */
  async clear(): Promise<void> {
    await reminderService.cancelAll();
    await Notifications.dismissAllNotificationsAsync();
    Notifications.clearLastNotificationResponse();
  },

  async schedule({ appointmentId, title, body, date }: Reminder): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      // O mesmo identificador substitui o aviso anterior do agendamento
      identifier: `appointment-${appointmentId}`,
      content: { title, body, sound: true, data: { appointmentId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  },
};
