import { Appointment } from '~/models/appointment.model';
import { ScheduleBlock } from '~/models/company.model';

import { checkSlot, DaySchedule, findClientOverlap, getDaySlots, getHoursOfDate, toMinutes } from './availability';

const range = (start: number, end: number) => ({ startHours: start, startMinutes: 0, endHours: end, endMinutes: 0 });
const hours = { ...range(9, 18), active: true, break: null };
const appointment = (start_time: string, end_time: string, extra: Partial<Appointment> = {}) =>
  ({ id: 'a1', client_id: 'c1', client_name: 'Ana', employee_id: 'e1', status: 'confirmed', start_time, end_time, ...extra }) as Appointment;
const block = (start_time: string | null, end_time: string | null, reason: string | null = null) =>
  ({ id: 'b', start_date: '2027-01-05', end_date: '2027-01-05', start_time, end_time, reason }) as ScheduleBlock;

const check = (time: string, schedule: Partial<DaySchedule> = {}, duration = 60, date = '2027-01-05', today = '2027-01-05') =>
  checkSlot({
    date, today, duration, start: toMinutes(time),
    schedule: { hours, blocks: [], appointments: [], employeeId: 'e1', ...schedule },
  });
const free = { blocker: null, warnings: [] };

it('[TDD-01] o atendimento precisa caber no expediente', () => {
  const slots = getDaySlots({
    date: '2027-01-05', today: '2027-01-05', duration: 60,
    schedule: { hours, blocks: [], appointments: [], employeeId: 'e1' },
  });
  expect(slots[0].time).toBe('09:00');
  expect(slots[1].time).toBe('09:15');
  expect(slots.filter(({ warnings }) => warnings.length === 0).at(-1)?.time).toBe('17:00');
  expect(check('17:15').warnings).toEqual(['Fora do expediente, que vai das 09:00 às 18:00.']);
  expect(check('08:45').warnings).toHaveLength(1);
});

it('[TDD-01] dia fechado não tem horários e avisa', () => {
  const closed = { ...hours, active: false };
  expect(getDaySlots({ date: '2027-01-05', today: '2027-01-05', duration: 30, schedule: { hours: closed, blocks: [], appointments: [], employeeId: 'e1' } })).toEqual([]);
  expect(check('10:00', { hours: closed }).warnings).toEqual(['Não há atendimento neste dia.']);
});

it('[TDD-01] usa o dia da semana certo e o horário do profissional', () => {
  const company = { segunda: hours, domingo: { ...hours, ...range(10, 12) } };
  expect(getHoursOfDate('2027-01-04', company, null)).toMatchObject({ active: true, startHours: 9 });
  expect(getHoursOfDate('2027-01-03', company, null)).toMatchObject({ active: true, startHours: 10 });
  expect(getHoursOfDate('2027-01-05', company, null).active).toBe(false);
  expect(getHoursOfDate('2027-01-04', company, { segunda: { ...hours, ...range(13, 20) } })).toMatchObject({ startHours: 13, endHours: 18 });
});

it('[TDD-02] intervalo ocupa o horário', () => {
  const withBreak = { hours: { ...hours, break: range(12, 13) } };
  expect(check('11:30', withBreak).warnings).toEqual(['Pega o intervalo das 12:00 às 13:00.']);
  expect(check('11:00', withBreak)).toEqual(free);
  expect(check('13:00', withBreak)).toEqual(free);
});

it('[TDD-03] folga do dia inteiro e por período', () => {
  expect(check('10:00', { blocks: [block(null, null, 'Feriado')] }).warnings).toEqual(['Folga o dia todo: Feriado.']);
  const morning = { blocks: [block('09:00:00', '11:00:00')] };
  expect(check('10:30', morning).warnings).toEqual(['Folga das 09:00 às 11:00.']);
  expect(check('11:00', morning)).toEqual(free);
});

it('[TDD-04] outro atendimento do profissional ocupa, e encostar não', () => {
  const day = { appointments: [appointment('10:00', '10:30')] };
  expect(check('10:15', day)).toEqual({
    blocker: 'Ocupado com Ana, das 10:00 às 10:30.\nPara usar este horário, remarque ou cancele antes.', warnings: [],
  });
  expect(check('10:30', day)).toEqual(free);
  expect(check('09:00', day)).toEqual(free);
  expect(check('10:15', { appointments: [appointment('10:00', '10:30', { employee_id: 'e2' })] })).toEqual(free);
});

it.each(['canceled', 'no_show'] as const)('[TDD-04] %s libera o horário', (status) => {
  expect(check('10:00', { appointments: [appointment('10:00', '10:30', { status })] })).toEqual(free);
});

it('[TDD-05] o agendamento em edição não conflita com ele mesmo', () => {
  expect(check('10:15', { appointments: [appointment('10:00', '10:30')], ignoreId: 'a1' })).toEqual(free);
});

it('[TDD-06] dia passado é recusado; hoje aceita qualquer hora', () => {
  expect(check('10:00', {}, 60, '2027-01-04').blocker).toMatch(/já passou/);
  expect(check('09:00')).toEqual(free);
});

it('[TDD-07] precisa terminar no mesmo dia', () => {
  expect(check('23:30').blocker).toMatch(/mesmo dia/);
  expect(check('23:00').blocker).toMatch(/mesmo dia/);
  expect(check('22:59').blocker).toBeNull();
});

it('[TDD-10] encontra o cliente com outro profissional no mesmo horário', () => {
  const find = (start: string, extra = {}) =>
    findClientOverlap({ appointments: [appointment('10:00', '10:30', { employee_id: 'e2', ...extra })], clientId: 'c1', start: toMinutes(start), duration: 30 });
  expect(find('10:15')?.id).toBe('a1');
  expect(find('10:30')).toBeUndefined();
  expect(find('10:15', { client_id: 'c2' })).toBeUndefined();
  expect(find('10:15', { status: 'canceled' })).toBeUndefined();
});
