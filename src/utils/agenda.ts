import dayjs from 'dayjs';
import 'dayjs/locale/pt-br';

import { Appointment, AppointmentStatus, PaymentMethod } from '~/models/appointment.model';

const ISO = 'YYYY-MM-DD';

export type AgendaPeriod = 'day' | 'week' | 'month';

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  completed: 'Concluído',
  canceled: 'Cancelado',
  no_show: 'Não compareceu',
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  cash: 'Dinheiro',
  credit: 'Crédito',
  debit: 'Débito',
};

export const isOpenStatus = (status: AppointmentStatus): boolean => status === 'pending' || status === 'confirmed';

export const formatMoney = (value: number): string =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

/** Primeiro e último dia do período. A semana começa na segunda-feira. */
export function getPeriodRange(date: string, period: AgendaPeriod): { from: string; to: string } {
  const day = dayjs(date);
  if (period === 'day') return { from: date, to: date };
  if (period === 'month') return { from: day.startOf('month').format(ISO), to: day.endOf('month').format(ISO) };
  const monday = day.subtract((day.day() + 6) % 7, 'day');
  return { from: monday.format(ISO), to: monday.add(6, 'day').format(ISO) };
}

/** Do início da primeira semana ao fim da última: cobre qualquer semana que toque o mês. */
export const getMonthRange = (month: string): { from: string; to: string } => {
  const { from, to } = getPeriodRange(`${month}-01`, 'month');
  return { from: getPeriodRange(from, 'week').from, to: getPeriodRange(to, 'week').to };
};

/** Quantidade e valor previsto, sem cancelados e faltas. */
export function summarize(appointments: Appointment[], { from, to }: { from: string; to: string }) {
  const counted = appointments.filter(
    ({ status, appointment_date: date }) => status !== 'canceled' && status !== 'no_show' && date >= from && date <= to
  );
  return { count: counted.length, total: counted.reduce((sum, { total_price }) => sum + total_price, 0) };
}

/** Já terminou e ainda não foi concluído, cancelado ou marcado como falta. */
export const isOverdue = ({ status, appointment_date, end_time }: Appointment, now: dayjs.Dayjs): boolean =>
  isOpenStatus(status) && `${appointment_date} ${end_time}` <= now.format(`${ISO} HH:mm`);

/** Ex.: "Terça-feira, 5 de janeiro" */
export const describeDate = (date: string): string => {
  const text = dayjs(date).locale('pt-br').format('dddd, D [de] MMMM');
  return text.charAt(0).toUpperCase() + text.slice(1);
};
