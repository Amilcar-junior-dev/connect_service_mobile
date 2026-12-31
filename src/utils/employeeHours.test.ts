import { DayHours } from '~/models/company.model';

import { describeDay, getEffectiveWeek, validateEmployeeWeek } from './employeeHours';

const day = (start: number, end: number, pause?: [number, number], active = true): DayHours => ({
  active,
  startHours: start,
  startMinutes: 0,
  endHours: end,
  endMinutes: 0,
  break: pause ? { startHours: pause[0], startMinutes: 0, endHours: pause[1], endMinutes: 0 } : null,
});
const week = (segunda: DayHours) => ({ segunda });
const effective = (own: DayHours, company: DayHours) => describeDay(getEffectiveWeek(week(own), week(company)).segunda);

it('[TDD-01] sem horário próprio, é o da empresa, com o intervalo dela', () => {
  const company = week(day(9, 18, [12, 13]));
  expect(getEffectiveWeek(null, company)).toEqual(company);
});

it.each([
  ['[TDD-02] recusa começar antes da empresa', day(8, 18), day(9, 18), 'A empresa atende das 09:00 às 18:00'],
  ['[TDD-02] recusa terminar depois da empresa', day(9, 19), day(9, 18), 'A empresa atende das 09:00 às 18:00'],
  ['[TDD-03] recusa dia em que a empresa não abre', day(9, 18), day(9, 18, undefined, false), 'A empresa não abre neste dia'],
  ['[TDD-02] recusa início depois do fim', day(18, 9), day(8, 19), 'O início precisa ser antes do fim'],
])('%s', (_name, own, company, message) => {
  expect(validateEmployeeWeek(week(own), week(company))).toEqual({ segunda: message });
});

it('[TDD-02] aceita horário igual ou menor, e ignora dia fechado', () => {
  expect(validateEmployeeWeek(week(day(9, 18)), week(day(9, 18)))).toEqual({});
  expect(validateEmployeeWeek(week(day(10, 17)), week(day(9, 18)))).toEqual({});
  expect(validateEmployeeWeek(week(day(1, 23, undefined, false)), week(day(9, 18)))).toEqual({});
});

it('[TDD-04] empresa reduzida: vale só a parte que cabe', () => {
  expect(effective(day(10, 18), day(9, 17))).toBe('10:00 às 17:00');
  expect(effective(day(8, 16), day(9, 17))).toBe('09:00 às 16:00');
});

it.each([
  ['sem parte em comum', day(8, 10), day(11, 18)],
  ['empresa fechada', day(9, 18), day(9, 18, undefined, false)],
  ['só sobra o intervalo', day(9, 18, [12, 14]), day(12, 14)],
])('[TDD-05] %s: dia fechado', (_name, own, company) => {
  expect(effective(own, company)).toBe('Fechado');
});

it('[TDD-06] usa só o intervalo próprio', () => {
  expect(effective(day(9, 18, [14, 15]), day(9, 18, [12, 13]))).toBe('09:00 às 18:00, intervalo das 14:00 às 15:00');
  expect(effective(day(9, 18), day(9, 18, [12, 13]))).toBe('09:00 às 18:00');
});

it.each([
  ['corta o fim do intervalo', day(9, 18, [12, 14]), day(9, 13), '09:00 às 12:00'],
  ['corta o início do intervalo', day(9, 18, [12, 14]), day(13, 18), '14:00 às 18:00'],
  ['intervalo todo depois do fim', day(9, 18, [15, 16]), day(9, 14), '09:00 às 14:00'],
  ['intervalo todo antes do início', day(9, 18, [10, 11]), day(12, 18), '12:00 às 18:00'],
])('[TDD-07] %s', (_name, own, company, expected) => {
  expect(effective(own, company)).toBe(expected);
});
