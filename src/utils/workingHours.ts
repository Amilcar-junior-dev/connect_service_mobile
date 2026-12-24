import { DayHours, TimeRange, WeekHours } from '~/models/company.model';

export const WEEK_DAYS = [
  { key: 'segunda', label: 'Segunda-feira' },
  { key: 'terca', label: 'Terça-feira' },
  { key: 'quarta', label: 'Quarta-feira' },
  { key: 'quinta', label: 'Quinta-feira' },
  { key: 'sexta', label: 'Sexta-feira' },
  { key: 'sabado', label: 'Sábado' },
  { key: 'domingo', label: 'Domingo' },
];

export interface Time {
  hours: number;
  minutes: number;
}
export type TimeField = 'start' | 'end' | 'breakStart' | 'breakEnd';

const CLOSED_DAY: DayHours = { active: false, startHours: 9, startMinutes: 0, endHours: 18, endMinutes: 0, break: null };
const DEFAULT_BREAK: TimeRange = { startHours: 12, startMinutes: 0, endHours: 13, endMinutes: 0 };

export const formatTime = (hours: number, minutes: number): string =>
  `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

/** Minutos desde a meia-noite. */
export const startOf = (range: TimeRange): number => range.startHours * 60 + range.startMinutes;
export const endOf = (range: TimeRange): number => range.endHours * 60 + range.endMinutes;

/** Mensagem do problema do dia, ou null. Dia fechado não é verificado. */
export function validateDay(day: DayHours): string | null {
  if (!day.active) return null;
  if (startOf(day) >= endOf(day)) return 'O início precisa ser antes do fim';
  if (!day.break) return null;
  if (startOf(day.break) >= endOf(day.break)) return 'O início do intervalo precisa ser antes do fim';
  if (startOf(day.break) < startOf(day) || endOf(day.break) > endOf(day)) {
    return 'O intervalo precisa ficar dentro do expediente';
  }
  if (startOf(day.break) === startOf(day) || endOf(day.break) === endOf(day)) {
    return 'O intervalo encosta no início ou no fim. Mude o expediente';
  }
  return null;
}

/** Problemas por dia. Objeto vazio quando está tudo certo. */
export function validateWeek(week: WeekHours): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const [key, day] of Object.entries(week)) {
    const error = validateDay(day);
    if (error) errors[key] = error;
  }
  return errors;
}

const isRange = (value: unknown): value is TimeRange => {
  if (typeof value !== 'object' || value === null) return false;
  const range = value as Record<string, unknown>;
  return ['startHours', 'startMinutes', 'endHours', 'endMinutes'].every((field) => Number.isInteger(range[field]));
};

/** Lê os horários gravados no banco. Dia ausente ou inválido aparece como fechado, nunca com horário inventado. */
export function readWeekHours(saved: unknown): WeekHours {
  const source = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  return Object.fromEntries(
    WEEK_DAYS.map(({ key }) => {
      const day = source[key];
      if (!isRange(day)) return [key, CLOSED_DAY];
      const { active, break: pause } = day as DayHours;
      return [key, { ...pickRange(day), active: active === true, break: isRange(pause) ? pickRange(pause) : null }];
    })
  );
}

const pickRange = ({ startHours, startMinutes, endHours, endMinutes }: TimeRange): TimeRange => ({
  startHours,
  startMinutes,
  endHours,
  endMinutes,
});

export function getTime(day: DayHours, field: TimeField): Time {
  const range = field === 'start' || field === 'end' ? day : (day.break ?? DEFAULT_BREAK);
  return field === 'start' || field === 'breakStart'
    ? { hours: range.startHours, minutes: range.startMinutes }
    : { hours: range.endHours, minutes: range.endMinutes };
}

export function setTime(day: DayHours, field: TimeField, { hours, minutes }: Time): DayHours {
  const change =
    field === 'start' || field === 'breakStart'
      ? { startHours: hours, startMinutes: minutes }
      : { endHours: hours, endMinutes: minutes };
  if (field === 'start' || field === 'end') return { ...day, ...change };
  return { ...day, break: { ...(day.break ?? DEFAULT_BREAK), ...change } };
}

export const toggleBreak = (day: DayHours): DayHours => ({ ...day, break: day.break ? null : DEFAULT_BREAK });

/** Leva horário e intervalo de um dia para os outros. Dia fechado continua fechado. */
export function copyToOtherDays(week: WeekHours, fromKey: string): WeekHours {
  const { active: _active, ...times } = week[fromKey];
  return Object.fromEntries(Object.entries(week).map(([key, day]) => [key, { ...day, ...times }]));
}
