import { DayHours } from '~/models/company.model';

import { copyToOtherDays, formatTime, readWeekHours, setTime, validateDay, validateWeek } from './workingHours';

const range = (start: number, end: number) => ({
  startHours: Math.floor(start / 60),
  startMinutes: start % 60,
  endHours: Math.floor(end / 60),
  endMinutes: end % 60,
});
const at = (hours: number, minutes = 0) => hours * 60 + minutes;
const day = (start: number, end: number, pause?: [number, number]): DayHours => ({
  active: true,
  ...range(start, end),
  break: pause ? range(...pause) : null,
});

describe('workingHours', () => {
  it.each([
    ['depois do fim', day(at(18), at(9))],
    ['igual ao fim', day(at(9), at(9))],
  ])('[TDD-01] recusa início %s', (_name, value) => {
    expect(validateDay(value)).toBe('O início precisa ser antes do fim');
    expect(validateWeek({ segunda: value, terca: day(at(9), at(18)) })).toEqual({ segunda: expect.any(String) });
  });

  it.each([
    ['antes do expediente', [at(8), at(10)], 'dentro do expediente'],
    ['depois do expediente', [at(17), at(19)], 'dentro do expediente'],
    ['invertido', [at(13), at(12)], 'antes do fim'],
    ['vazio', [at(12), at(12)], 'antes do fim'],
    ['igual ao expediente', [at(9), at(18)], 'Mude o expediente'],
  ] as [string, [number, number], string][])('[TDD-02] recusa intervalo %s', (_name, pause, message) => {
    expect(validateDay(day(at(9), at(18), pause))).toContain(message);
  });

  it.each([
    ['no início', [at(9), at(10)]],
    ['no fim', [at(17), at(18)]],
  ] as [string, [number, number]][])('[TDD-03] recusa intervalo encostado %s', (_name, pause) => {
    expect(validateDay(day(at(9), at(18), pause))).toContain('Mude o expediente');
  });

  it('[TDD-03] aceita intervalo a 15 minutos das pontas', () => {
    expect(validateDay(day(at(9), at(18), [at(9, 15), at(17, 45)]))).toBeNull();
  });

  it('[TDD-04] ignora dia fechado com horas inválidas', () => {
    expect(validateWeek({ domingo: { ...day(at(18), at(9)), active: false } })).toEqual({});
  });

  it('[TDD-05] lê registro antigo, sem intervalo', () => {
    const old = { active: true, ...range(at(8), at(17)) };
    const week = readWeekHours({ segunda: old });
    expect(week.segunda).toEqual({ ...old, break: null });
    expect(validateDay(week.segunda)).toBeNull();
  });

  it.each([null, undefined, 'x', { segunda: { active: true } }])(
    '[TDD-05] sem horário válido gravado, mostra fechado (%p)',
    (saved) => {
      const week = readWeekHours(saved);
      expect(Object.keys(week)).toHaveLength(7);
      expect(Object.values(week).some((value) => value.active)).toBe(false);
    }
  );

  it('[TDD-06] formata em 24 horas', () => {
    expect(formatTime(9, 5)).toBe('09:05');
    expect(formatTime(18, 0)).toBe('18:00');
  });

  it('[TDD-25] muda só o lado escolhido do intervalo', () => {
    const changed = setTime(day(at(9), at(18), [at(12), at(13)]), 'breakEnd', { hours: 14, minutes: 15 });
    expect(changed).toEqual(day(at(9), at(18), [at(12), at(14, 15)]));
  });

  it('[TDD-23] copia horário e intervalo sem abrir dia fechado', () => {
    const segunda = day(at(8), at(20), [at(12), at(13)]);
    const week = copyToOtherDays(
      { segunda, terca: day(at(9), at(18)), domingo: { ...day(at(9), at(13)), active: false } },
      'segunda'
    );
    expect(week).toEqual({ segunda, terca: segunda, domingo: { ...segunda, active: false } });
  });
});
