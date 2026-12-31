import { Appointment } from '~/models/appointment.model';
import { DayHours, ScheduleBlock } from '~/models/company.model';

import { checkSlot, toMinutes } from './availability';

/** O atendimento cai dentro da folga. Quem busca já filtrou o profissional. */
export function isInBlock(appointment: Appointment, block: Omit<ScheduleBlock, 'id'>): boolean {
  const { appointment_date: date, start_time, end_time } = appointment;
  if (date < block.start_date || date > block.end_date) return false;
  if (!block.start_time || !block.end_time) return true;
  return start_time < block.end_time.slice(0, 5) && end_time > block.start_time.slice(0, 5);
}

const fits = ({ appointment_date: date, start_time, end_time }: Appointment, hours: DayHours): boolean => {
  const start = toMinutes(start_time);
  const schedule = { hours, blocks: [], appointments: [], employeeId: '' };
  return checkSlot({ date, start, duration: toMinutes(end_time) - start, schedule, today: date }).warnings.length === 0;
};

/** Cabia no horário antigo e não cabe no novo. Quem já estava fora foi marcado assim de propósito. */
export const leftHours = (appointment: Appointment, before: DayHours, after: DayHours): boolean =>
  fits(appointment, before) && !fits(appointment, after);
