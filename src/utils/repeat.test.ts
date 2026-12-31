import { addDays, daysBetween, getLastRepeatDate, getRepeatDates } from './repeat';

it('[TDD-22] toda semana e a cada 15 dias, até a data final', () => {
  expect(getRepeatDates({ start: '2027-01-05', every: 'weekly', until: '2027-01-26' })).toEqual([
    '2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26',
  ]);
  expect(getRepeatDates({ start: '2027-01-05', every: 'biweekly', until: '2027-02-01' })).toEqual(['2027-01-05', '2027-01-19']);
});

it('[TDD-22] todo mês no dia 31 usa o último dia do mês e volta ao 31', () => {
  expect(getRepeatDates({ start: '2027-01-31', every: 'monthly', until: '2027-05-31' })).toEqual([
    '2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31',
  ]);
});

it('[TDD-22] nunca passa de 6 meses', () => {
  expect(getLastRepeatDate('2027-01-05')).toBe('2027-07-05');
  const dates = getRepeatDates({ start: '2027-01-05', every: 'weekly', until: '2030-01-01' });
  expect(dates).toHaveLength(26);
  expect(dates[dates.length - 1] <= '2027-07-05').toBe(true);
});

it('[TDD-24] anda os mesmos dias, para frente e para trás', () => {
  expect(daysBetween('2027-01-05', '2027-01-12')).toBe(7);
  expect(addDays('2027-02-01', daysBetween('2027-01-12', '2027-01-05'))).toBe('2027-01-25');
});
