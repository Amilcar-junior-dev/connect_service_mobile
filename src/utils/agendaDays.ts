import { Appointment } from '~/models/appointment.model';

import { getMonthRange, getPeriodRange } from './agenda';
import { addDays, addMonths } from './repeat';

/** Semanas a mais que cabem na lista: acima disso, a busca de cada minuto fica pesada. */
export const MAX_EXTRA_WEEKS = 8;

/** Domingo da semana do dia tocado, mais as semanas pedidas. */
export const getListEnd = (date: string, extraWeeks: number): string =>
  addDays(getPeriodRange(date, 'week').to, extraWeeks * 7);

/** Meses que precisam ser buscados para a lista. Cada busca já cobre as semanas das pontas do mês. */
export function getListMonths(date: string, end: string): string[] {
  const months = [date.slice(0, 7)];
  while (getMonthRange(months[months.length - 1]).to < end) {
    months.push(addMonths(`${months[months.length - 1]}-01`, 1).slice(0, 7));
  }
  return months;
}

/** O dia tocado, mesmo vazio, e os seguintes que têm agendamento. */
export const getListDays = (date: string, appointments: Appointment[]): string[] =>
  [...new Set([date, ...appointments.map(({ appointment_date }) => appointment_date)])].sort();
