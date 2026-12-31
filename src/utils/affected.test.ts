import { DayHours } from '~/models/company.model';

import { isInBlock, leftHours } from './affected';
import { booking, TODAY } from './testing/appointmentFixtures';

const day = (start: number, end: number, extra: Partial<DayHours> = {}): DayHours => ({
  active: true, startHours: start, startMinutes: 0, endHours: end, endMinutes: 0, break: null, ...extra,
});
const block = (start_time: string | null, end_time: string | null, date = TODAY) => ({
  start_date: date, end_date: date, start_time, end_time, reason: null,
});

it('[TDD-25] folga do dia todo ou de um período pega quem cai nela, e encostar não', () => {
  // Atendimento das 10:00 às 10:30
  expect(isInBlock(booking, block(null, null))).toBe(true);
  expect(isInBlock(booking, block(null, null, '2027-01-06'))).toBe(false);
  expect(isInBlock(booking, block('10:15:00', '12:00:00'))).toBe(true);
  expect(isInBlock(booking, block('10:30:00', '12:00:00'))).toBe(false);
  expect(isInBlock(booking, block('08:00:00', '10:00:00'))).toBe(false);
});

it('[TDD-25] horário reduzido, intervalo novo e dia fechado deixam o atendimento de fora', () => {
  expect(leftHours(booking, day(9, 18), day(11, 18))).toBe(true);
  expect(leftHours(booking, day(9, 18), day(10, 18))).toBe(false);
  expect(leftHours(booking, day(9, 18), day(9, 18, { active: false }))).toBe(true);
  const pause = { startHours: 10, startMinutes: 0, endHours: 11, endMinutes: 0 };
  expect(leftHours(booking, day(9, 18), day(9, 18, { break: pause }))).toBe(true);
});

it('[TDD-25] quem já estava fora do horário antigo não entra na lista', () => {
  expect(leftHours(booking, day(12, 18), day(13, 18))).toBe(false);
});
