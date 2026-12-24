import { DayHours, TimeRange, WeekHours } from '~/models/company.model';

import { endOf, formatTime, startOf, validateDay } from './workingHours';

const toRange = (start: number, end: number): TimeRange => ({
  startHours: Math.floor(start / 60),
  startMinutes: start % 60,
  endHours: Math.floor(end / 60),
  endMinutes: end % 60,
});

const describe = (range: TimeRange): string =>
  `${formatTime(range.startHours, range.startMinutes)} às ${formatTime(range.endHours, range.endMinutes)}`;

/** Parte do dia do profissional que cabe no expediente da empresa. O intervalo é sempre o dele. */
function effectiveDay(own: DayHours, company: DayHours | undefined): DayHours {
  const closed = { ...own, active: false, break: null };
  if (!own.active || !company?.active) return closed;
  let start = Math.max(startOf(own), startOf(company));
  let end = Math.min(endOf(own), endOf(company));
  let pause = own.break ? { start: startOf(own.break), end: endOf(own.break) } : null;
  // Intervalo que ficou na ponta do expediente deixa de ser intervalo
  if (pause && pause.start <= start) {
    start = Math.max(start, pause.end);
    pause = null;
  } else if (pause && pause.end >= end) {
    end = Math.min(end, pause.start);
    pause = null;
  }
  if (start >= end) return closed;
  return { ...toRange(start, end), active: true, break: pause && toRange(pause.start, pause.end) };
}

/** Horário em que o profissional atende de fato. Sem horário próprio, é o da empresa. */
export function getEffectiveWeek(own: WeekHours | null, company: WeekHours): WeekHours {
  if (!own) return company;
  return Object.fromEntries(Object.entries(own).map(([key, day]) => [key, effectiveDay(day, company[key])]));
}

/** Problemas por dia, contando o limite do horário da empresa. */
export function validateEmployeeWeek(own: WeekHours, company: WeekHours): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const [key, day] of Object.entries(own)) {
    if (!day.active) continue;
    const limit = company[key];
    const error = validateDay(day);
    if (error) errors[key] = error;
    else if (!limit?.active) errors[key] = 'A empresa não abre neste dia';
    else if (startOf(day) < startOf(limit) || endOf(day) > endOf(limit)) {
      errors[key] = `A empresa atende das ${describe(limit)}`;
    }
  }
  return errors;
}

/** Ex.: "09:00 às 18:00, intervalo das 12:00 às 13:00" */
export function describeDay(day: DayHours): string {
  if (!day.active) return 'Fechado';
  return day.break ? `${describe(day)}, intervalo das ${describe(day.break)}` : describe(day);
}
