import { formatPhone, isValidPhone, normalizePhone } from './phone';

describe('phone', () => {
  it.each([
    ['(11) 98888-7777', '11988887777'],
    ['11988887777', '11988887777'],
    ['+55 11 98888-7777', '11988887777'],
    ['+55 (11) 3333-4444', '1133334444'],
    ['(55) 98888-7777', '55988887777'],
    [null, ''],
  ])('[TDD-14] normalizePhone(%s) devolve %s', (value, expected) => {
    expect(normalizePhone(value)).toBe(expected);
  });

  it.each([
    ['11988887777', '(11) 98888-7777'],
    ['1133334444', '(11) 3333-4444'],
    ['119', '119'],
    [undefined, ''],
  ])('[TDD-15] formatPhone(%s) devolve %s', (value, expected) => {
    expect(formatPhone(value)).toBe(expected);
  });

  it('[TDD-15] só aceita 10 ou 11 dígitos', () => {
    expect(isValidPhone('(11) 3333-4444')).toBe(true);
    expect(isValidPhone('(11) 98888-7777')).toBe(true);
    expect(isValidPhone('(11) 9888')).toBe(false);
    expect(isValidPhone('119888877776')).toBe(false);
    expect(isValidPhone('(01) 19888-8777')).toBe(false);
  });
});
