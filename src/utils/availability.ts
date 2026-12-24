import dayjs from 'dayjs';

import { Appointment, AppointmentStatus } from '~/models/appointment.model';
import { DayHours, ScheduleBlock } from '~/models/company.model';

import { getEffectiveWeek } from './employeeHours';
import { endOf, formatTime, readWeekHours, startOf, WEEK_DAYS } from './workingHours';

export const SLOT_MINUTES = 15;
const DAY_MINUTES = 24 * 60;
/** Cancelado e falta liberam o horário. */
const HOLDS_TIME: AppointmentStatus[] = ['pending', 'confirmed', 'completed'];

/** Tudo o que define os horários de um profissional em um dia. */
export interface DaySchedule {
  hours: DayHours;
  blocks: ScheduleBlock[];
  /** Agendamentos do dia, de toda a equipe. */
  appointments: Appointment[];
  employeeId: string;
  /** Agendamento em edição: o horário dele conta como livre. */
  ignoreId?: string;
}

export interface SlotCheck {
  /** Impede marcar: dia passado, virada do dia ou outro atendimento no horário. */
  blocker: string | null;
  /** Fora do expediente, intervalo ou folga: o dono pode confirmar mesmo assim. */
  warnings: string[];
}

export const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};
export const fromMinutes = (minutes: number): string => formatTime(Math.floor(minutes / 60), minutes % 60);

/** Expediente do profissional na data, já limitado pelo da empresa. */
export function getHoursOfDate(date: string, companyHours: unknown, employeeHours: unknown): DayHours {
  const week = getEffectiveWeek(employeeHours ? readWeekHours(employeeHours) : null, readWeekHours(companyHours));
  // dayjs começa no domingo; WEEK_DAYS, na segunda
  return week[WEEK_DAYS[(dayjs(date).day() + 6) % 7].key];
}

interface SlotOptions {
  date: string;
  /** Minutos desde a meia-noite. */
  start: number;
  duration: number;
  schedule: DaySchedule;
  today: string;
}

export function checkSlot({ date, start, duration, schedule, today }: SlotOptions): SlotCheck {
  const end = start + duration;
  const overlaps = (from: number, to: number) => start < to && end > from;
  if (date < today) return { blocker: 'Não dá para marcar em um dia que já passou.', warnings: [] };
  if (end >= DAY_MINUTES) {
    return { blocker: 'O atendimento precisa terminar no mesmo dia.', warnings: [] };
  }

  const { hours, blocks, appointments, employeeId, ignoreId } = schedule;
  const busy = appointments.filter(
    (item) =>
      item.employee_id === employeeId &&
      item.id !== ignoreId &&
      HOLDS_TIME.includes(item.status) &&
      overlaps(toMinutes(item.start_time), toMinutes(item.end_time))
  );
  if (busy.length > 0) {
    const names = busy.map((item) => `Ocupado com ${item.client_name}, das ${item.start_time} às ${item.end_time}.`);
    return { blocker: [...names, 'Para usar este horário, remarque ou cancele antes.'].join('\n'), warnings: [] };
  }

  const warnings: string[] = [];
  if (!hours.active) warnings.push('Não há atendimento neste dia.');
  else {
    if (start < startOf(hours) || end > endOf(hours)) {
      warnings.push(`Fora do expediente, que vai das ${fromMinutes(startOf(hours))} às ${fromMinutes(endOf(hours))}.`);
    }
    if (hours.break && overlaps(startOf(hours.break), endOf(hours.break))) {
      warnings.push(`Pega o intervalo das ${fromMinutes(startOf(hours.break))} às ${fromMinutes(endOf(hours.break))}.`);
    }
  }
  for (const { start_time, end_time, reason } of blocks) {
    const isAllDay = !start_time || !end_time;
    if (isAllDay || overlaps(toMinutes(start_time), toMinutes(end_time))) {
      const period = isAllDay ? 'o dia todo' : `das ${start_time.slice(0, 5)} às ${end_time.slice(0, 5)}`;
      warnings.push(`Folga ${period}${reason ? `: ${reason}` : ''}.`);
    }
  }
  return { blocker: null, warnings };
}

export interface TimeSlot extends SlotCheck {
  time: string;
}

/** Horários de 15 em 15 minutos dentro do expediente. Dia sem atendimento não tem nenhum. */
export function getDaySlots(options: Omit<SlotOptions, 'start'>): TimeSlot[] {
  const { hours } = options.schedule;
  if (!hours.active) return [];
  const slots: TimeSlot[] = [];
  for (let start = startOf(hours); start < endOf(hours); start += SLOT_MINUTES) {
    slots.push({ time: fromMinutes(start), ...checkSlot({ ...options, start }) });
  }
  return slots;
}

/** Outro atendimento do mesmo cliente no horário, com qualquer profissional. */
export function findClientOverlap(options: {
  appointments: Appointment[];
  clientId: string;
  start: number;
  duration: number;
  ignoreId?: string;
}): Appointment | undefined {
  const { appointments, clientId, start, duration, ignoreId } = options;
  return appointments.find(
    (item) =>
      item.client_id === clientId &&
      item.id !== ignoreId &&
      HOLDS_TIME.includes(item.status) &&
      start < toMinutes(item.end_time) &&
      start + duration > toMinutes(item.start_time)
  );
}
