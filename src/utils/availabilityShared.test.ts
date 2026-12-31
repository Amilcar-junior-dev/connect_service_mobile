import shared from '../../supabase/tests/horarios.json';

import { DaySchedule, getDaySlots, getHoursOfDate } from './availability';

// O banco (supabase/tests/pagina.sql) roda os mesmos casos: a página e o app não podem divergir
it.each(shared.cases)('[DB-06] $name', ({ company, employee, minutes, appointments, blocks, expected }) => {
  const { date } = shared;
  const schedule = {
    hours: getHoursOfDate(date, company, employee),
    employeeId: 'e1',
    appointments: appointments.map(({ start, end, status }, index) => ({
      id: String(index), employee_id: 'e1', client_id: 'c1', client_name: 'Ana', start_time: start, end_time: end, status,
    })),
    blocks: blocks.map(({ start, end }) => ({
      id: 'b', start_date: date, end_date: date, start_time: start, end_time: end, reason: null,
    })),
  } as unknown as DaySchedule;
  const free = getDaySlots({ date, duration: minutes, today: date, schedule }).filter(
    ({ blocker, warnings }) => !blocker && warnings.length === 0
  );
  expect(free.map(({ time }) => time)).toEqual(expected);
});
