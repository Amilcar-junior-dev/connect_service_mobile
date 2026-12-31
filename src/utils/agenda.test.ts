import dayjs from 'dayjs';

import { Appointment } from '~/models/appointment.model';

import { describeDate, describeShortDate, getMonthRange, getPeriodRange, isOverdue, summarize, timeAgo } from './agenda';

const item = (appointment_date: string, status = 'confirmed', total_price = 50) =>
  ({ appointment_date, status, total_price, end_time: '10:30' }) as Appointment;

it('[TDD-16] a semana começa na segunda-feira', () => {
  // 2027-01-03 é domingo
  expect(getPeriodRange('2027-01-03', 'week')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  expect(getPeriodRange('2027-01-04', 'week')).toEqual({ from: '2027-01-04', to: '2027-01-10' });
  expect(getPeriodRange('2027-02-10', 'month')).toEqual({ from: '2027-02-01', to: '2027-02-28' });
  expect(getMonthRange('2027-01')).toEqual({ from: '2026-12-28', to: '2027-01-31' });
});

it('[TDD-16] conta o previsto, sem cancelados e faltas', () => {
  const list = [
    item('2027-01-05'), item('2027-01-05', 'completed', 40), item('2027-01-05', 'pending', 10),
    item('2027-01-05', 'canceled'), item('2027-01-05', 'no_show'), item('2027-01-06'),
  ];
  expect(summarize(list, { from: '2027-01-05', to: '2027-01-05' })).toEqual({ count: 3, total: 100 });
  expect(summarize(list, { from: '2027-01-04', to: '2027-01-10' })).toEqual({ count: 4, total: 150 });
});

it('[TDD-17] só falta concluir o que terminou e segue em aberto', () => {
  const now = dayjs('2027-01-05T10:30');
  expect(isOverdue(item('2027-01-05'), now)).toBe(true);
  expect(isOverdue(item('2027-01-05'), now.subtract(1, 'minute'))).toBe(false);
  expect(isOverdue(item('2027-01-04', 'pending'), now)).toBe(true);
  for (const status of ['completed', 'canceled', 'no_show']) expect(isOverdue(item('2027-01-04', status), now)).toBe(false);
});

it('[TDD-14] mostra o dia por extenso', () => {
  expect(describeDate('2027-01-05')).toBe('Terça-feira, 5 de janeiro');
});

describe('avisos da página', () => {
  const now = dayjs('2027-01-05T12:00:00');

  it.each([
    ['2027-01-05T12:00:30', 'agora'],
    ['2027-01-05T11:59:30', 'agora'],
    ['2027-01-05T11:55:00', 'há 5 min'],
    ['2027-01-05T11:00:00', 'há 1 h'],
    ['2027-01-04T13:00:00', 'há 23 h'],
    ['2027-01-04T11:00:00', 'ontem'],
    ['2027-01-03T23:00:00', 'há 2 dias'],
  ])('[TDD-10] %s: %s', (at, text) => {
    expect(timeAgo(at, now)).toBe(text);
  });

  it('[TDD-10] dia curto', () => {
    expect(describeShortDate('2027-01-02')).toBe('Sáb, 2 jan');
  });
});
