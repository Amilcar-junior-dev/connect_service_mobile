import { calculateAge, isValidBirthDate } from './birthDate';

describe('birthDate', () => {
  it.each([
    ['véspera do aniversário', new Date(2026, 4, 9), 35],
    ['dia do aniversário', new Date(2026, 4, 10), 36],
    ['depois do aniversário', new Date(2026, 11, 22), 36],
  ])('[TDD-16] calcula a idade na %s', (_label, today, expected) => {
    expect(calculateAge('10/05/1990', today)).toBe(expected);
  });

  it.each(['31/02/2000', '99/99/9999', '10/05/2027', '10/05/1899', 'abc', '10/05/90', ''])(
    '[TDD-17] recusa a data "%s"',
    (value) => {
      expect(isValidBirthDate(value, new Date(2026, 11, 22))).toBe(false);
    }
  );

  it('[TDD-17] aceita 29 de fevereiro só em ano bissexto', () => {
    expect(isValidBirthDate('29/02/2000')).toBe(true);
    expect(isValidBirthDate('29/02/2001')).toBe(false);
  });
});
