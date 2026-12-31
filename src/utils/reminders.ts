import dayjs from 'dayjs';

import { Appointment } from '~/models/appointment.model';
import { Reminder } from '~/services/reminderService';

import { isOpenStatus } from './agenda';

export const REMINDER_MINUTES = 15;
/** O iPhone guarda até 64 avisos por app. */
export const MAX_REMINDERS = 60;


/** Avisos dos próximos atendimentos em aberto, do mais próximo ao mais distante. */
export const planReminders = (appointments: Appointment[], now: dayjs.Dayjs): Reminder[] =>
  appointments
    .filter(({ status }) => isOpenStatus(status))
    .map((item) => ({
      item,
      date: dayjs(`${item.appointment_date}T${item.start_time}`).subtract(REMINDER_MINUTES, 'minute'),
    }))
    .filter(({ date }) => date.isAfter(now))
    .sort((a, b) => a.date.valueOf() - b.date.valueOf())
    .slice(0, MAX_REMINDERS)
    .map(({ item, date }) => ({
      appointmentId: item.id,
      title: `${item.client_name} às ${item.start_time}`,
      body: `${item.services.map(({ name }) => name).join(', ')}, com ${item.employee_name}`,
      date: date.toDate(),
    }));
