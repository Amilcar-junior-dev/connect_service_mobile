import { addDays, capitalize, daysBetween, monthName, monthStart, weekdayIndex, yearOf } from './date';

export interface CalendarView {
  title: string;
  first: string;
  days: number;
  /** Colunas vazias antes do primeiro dia. */
  blanks: number;
}

interface CalendarRange {
  today: string;
  windowDays: number;
}

const lastDayOf = (view: CalendarView): string => addDays(view.first, view.days - 1);

/**
 * Página do calendário, contada a partir do mês atual.
 * No mês atual, as semanas que já passaram não ocupam espaço e, no fim do mês, segue pelas próximas até 4 semanas.
 */
export function calendarView(today: string, index: number): CalendarView {
  const month = monthStart(today, index);
  const length = daysBetween(month, monthStart(today, index + 1));
  if (index > 0) return { title: `${capitalize(monthName(month))} de ${yearOf(month)}`, first: month, days: length, blanks: weekdayIndex(month) };

  const monday = addDays(today, -weekdayIndex(today));
  const first = monday > month ? monday : month;
  const blanks = weekdayIndex(first);
  const untilEnd = length - daysBetween(month, first);
  const days = Math.max(untilEnd, 28 - blanks);
  const next = monthStart(today, 1);
  return {
    title: days > untilEnd ? `${capitalize(monthName(month))} e ${monthName(next)}` : `${capitalize(monthName(month))} de ${yearOf(month)}`,
    first, days, blanks,
  };
}

/** Última página que ainda tem algum dia da agenda aberta. */
export function lastViewIndex({ today, windowDays }: CalendarRange): number {
  const end = addDays(today, windowDays);
  if (end <= lastDayOf(calendarView(today, 0))) return 0;
  const [year, month] = today.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  return Math.max(1, (endYear - year) * 12 + endMonth - month);
}

export function viewIndexOf(today: string, date: string): number {
  if (date <= lastDayOf(calendarView(today, 0))) return 0;
  const [year, month] = today.split('-').map(Number);
  const [dateYear, dateMonth] = date.split('-').map(Number);
  return (dateYear - year) * 12 + dateMonth - month;
}

export const viewDates = (view: CalendarView): string[] => Array.from({ length: view.days }, (_, i) => addDays(view.first, i));

export interface Period {
  name: string;
  times: string[];
}

export const splitPeriods = (times: string[]): Period[] =>
  [
    { name: 'Manhã', times: times.filter((time) => time < '12:00') },
    { name: 'Tarde', times: times.filter((time) => time >= '12:00' && time < '18:00') },
    { name: 'Noite', times: times.filter((time) => time >= '18:00') },
  ].filter((period) => period.times.length > 0);
