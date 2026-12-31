import dayjs from 'dayjs';

const ISO = 'YYYY-MM-DD';
export const MAX_REPEAT_MONTHS = 6;

export type RepeatEvery = 'weekly' | 'biweekly' | 'monthly';

export const REPEAT_LABELS: Record<RepeatEvery, string> = {
  weekly: 'Toda semana',
  biweekly: 'A cada 15 dias',
  monthly: 'Todo mês',
};

export const addMonths = (date: string, months: number): string => dayjs(date).add(months, 'month').format(ISO);

/** Última data que uma repetição pode ter. */
export const getLastRepeatDate = (start: string): string => addMonths(start, MAX_REPEAT_MONTHS);

/** Datas da repetição, contando a primeira. No mês sem o dia 31, por exemplo, usa o último dia. */
export function getRepeatDates({ start, every, until }: { start: string; every: RepeatEvery; until: string }): string[] {
  const last = [until, getLastRepeatDate(start)].sort()[0];
  const dates: string[] = [];
  for (let step = 0; ; step += 1) {
    // Sempre a partir da primeira: somar mês a mês perderia o dia 31 depois de fevereiro
    const date = (
      every === 'monthly' ? dayjs(start).add(step, 'month') : dayjs(start).add(step * (every === 'weekly' ? 7 : 14), 'day')
    ).format(ISO);
    if (date > last) return dates;
    dates.push(date);
  }
}

/** Quantos dias o agendamento andou. Os próximos da repetição andam o mesmo tanto. */
export const daysBetween = (from: string, to: string): number => dayjs(to).startOf('day').diff(dayjs(from).startOf('day'), 'day');

export const addDays = (date: string, days: number): string => dayjs(date).add(days, 'day').format(ISO);
