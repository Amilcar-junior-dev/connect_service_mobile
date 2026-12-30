// Datas como texto "AAAA-MM-DD" e horas como "HH:MM", sempre no horário de Brasília, como no banco.
const DAY_MS = 86_400_000;
const ZONE = 'America/Sao_Paulo';

const toUtc = (date: string): Date => new Date(`${date}T00:00:00Z`);
const toText = (date: Date): string => date.toISOString().slice(0, 10);
const format = (date: string, options: Intl.DateTimeFormatOptions): string =>
  toUtc(date).toLocaleDateString('pt-BR', { ...options, timeZone: 'UTC' });

export const addDays = (date: string, days: number): string => toText(new Date(toUtc(date).getTime() + days * DAY_MS));
export const daysBetween = (from: string, to: string): number => (toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS;
/** Segunda é 0 e domingo é 6, como as colunas do calendário. */
export const weekdayIndex = (date: string): number => (toUtc(date).getUTCDay() + 6) % 7;
export const dayOfMonth = (date: string): number => Number(date.slice(8));

export function monthStart(date: string, offset = 0): string {
  const [year, month] = date.split('-').map(Number);
  return toText(new Date(Date.UTC(year, month - 1 + offset, 1)));
}

export const monthName = (date: string): string => format(date, { month: 'long' });
export const yearOf = (date: string): string => date.slice(0, 4);
/** "terça-feira, 8 de janeiro" */
export const longDate = (date: string): string => format(date, { weekday: 'long', day: 'numeric', month: 'long' });
/** "08/01" */
export const shortDate = (date: string): string => `${date.slice(8)}/${date.slice(5, 7)}`;
export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "2030-01-08T08:00:00" vira "terça-feira, 8 de janeiro, às 08:00" */
export const longMoment = (moment: string): string => `${longDate(moment.slice(0, 10))}, às ${moment.slice(11, 16)}`;

const momentIn = (date: Date, timeZone?: string): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
};

export const nowInBrasilia = (now: Date = new Date()): string => momentIn(now, ZONE);
export const isOutsideBrasilia = (now: Date = new Date()): boolean => momentIn(now) !== momentIn(now, ZONE);

/** O instante real de um horário de Brasília, para o calendário de quem estiver em outro fuso. */
export function brasiliaInstant(date: string, time: string): Date {
  const asUtc = new Date(`${date}T${time}:00Z`);
  const offset = asUtc.getTime() - new Date(`${momentIn(asUtc, ZONE)}:00Z`).getTime();
  return new Date(asUtc.getTime() + offset);
}

/** Subtrai minutos de um horário local. Mesmo formato do banco, sem segundos. */
export const minutesBefore = (date: string, time: string, minutes: number): string =>
  new Date(new Date(`${date}T${time}:00Z`).getTime() - minutes * 60_000).toISOString().slice(0, 16);
