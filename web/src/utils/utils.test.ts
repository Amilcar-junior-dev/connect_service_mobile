import { contrastRatio } from '@app/contrast';
import { describe, expect, it } from 'vitest';

import { answers, companyWith } from '~/testing/fakeDatabase';

import { isBookingCode, newBookingCode } from './bookingCode';
import { calendarView, lastViewIndex, splitPeriods, viewIndexOf } from './calendar';
import { calendarFile, googleCalendarUrl } from './calendarEvent';
import { groupByCategory, totalsOf } from './catalog';
import { addDays, brasiliaInstant, isOutsideBrasilia, longDate, longMoment, minutesBefore, nowInBrasilia } from './date';
import { EMPTY_DETAILS, maskBirthDate, maskPhone, validateDetails, type Details } from './fields';
import { formatDuration, formatPrice, initialsOf, joinNames } from './format';
import { companyLinks, safeImage, socialLink } from './links';
import { themeFrom } from './theme';

const { rules, company } = answers.company;
const TODAY = '2030-01-07';

describe('datas', () => {
  it('conta e escreve datas sem depender do fuso do aparelho', () => {
    expect(addDays('2030-12-31', 1)).toBe('2031-01-01');
    expect(longDate('2030-01-08')).toBe('terça-feira, 8 de janeiro');
    expect(longMoment('2030-01-08T08:00:00')).toBe('terça-feira, 8 de janeiro, às 08:00');
    expect(minutesBefore('2030-01-08', '01:00', 120)).toBe('2030-01-07T23:00');
    expect(nowInBrasilia()).toBe('2030-01-07T14:20');
    expect(isOutsideBrasilia()).toBe(false);
  });

  it('horário de Brasília vira o instante certo, inclusive no antigo horário de verão', () => {
    expect(brasiliaInstant('2030-01-08', '23:30').toISOString()).toBe('2030-01-09T02:30:00.000Z');
    expect(brasiliaInstant('2018-12-10', '10:00').toISOString()).toBe('2018-12-10T12:00:00.000Z');
  });
});

describe('calendário', () => {
  it('mês atual começa na semana de hoje e segue por pelo menos 4 semanas', () => {
    expect(calendarView(TODAY, 0)).toEqual({ title: 'Janeiro e fevereiro', first: '2030-01-07', days: 28, blanks: 0 });
    expect(calendarView('2030-01-01', 0)).toEqual({ title: 'Janeiro de 2030', first: '2030-01-01', days: 31, blanks: 1 });
    expect(calendarView('2030-01-31', 0)).toEqual({ title: 'Janeiro e fevereiro', first: '2030-01-28', days: 28, blanks: 0 });
    expect(calendarView('2026-12-28', 1)).toEqual({ title: 'Janeiro de 2027', first: '2027-01-01', days: 31, blanks: 4 });
  });

  it('nenhum mês passa dos 31 dias que o banco aceita, em um ano inteiro', () => {
    const sizes = Array.from({ length: 366 }, (_, i) => calendarView(addDays('2028-01-01', i), 0));
    expect(Math.max(...sizes.map((view) => view.days))).toBe(31);
    expect(sizes.every((view, i) => view.first <= addDays('2028-01-01', i))).toBe(true);
  });

  it('vai até o mês do fim da agenda aberta', () => {
    expect(lastViewIndex({ today: TODAY, windowDays: 27 })).toBe(0);
    expect(lastViewIndex({ today: TODAY, windowDays: 28 })).toBe(1);
    expect(lastViewIndex({ today: TODAY, windowDays: 60 })).toBe(2);
    expect(viewIndexOf(TODAY, '2030-02-03')).toBe(0);
    expect(viewIndexOf(TODAY, '2030-02-04')).toBe(1);
  });

  it('12:00 é tarde e 18:00 é noite', () => {
    expect(splitPeriods(['11:59', '12:00', '17:59', '18:00'])).toEqual([
      { name: 'Manhã', times: ['11:59'] }, { name: 'Tarde', times: ['12:00', '17:59'] }, { name: 'Noite', times: ['18:00'] },
    ]);
  });
});

describe('campos', () => {
  const valid: Details = { ...EMPTY_DETAILS, name: 'Ana', phone: '(11) 95555-0142', payment: 'pix' };
  const wrong = (changes: Partial<Details>, mode: Partial<typeof rules> = {}) =>
    Object.keys(validateDetails({ ...valid, ...changes }, { ...rules, ...mode }, TODAY));

  it('confere cada campo pela regra do banco', () => {
    expect(wrong({})).toEqual([]);
    expect(wrong({ name: 'A', phone: '119555' })).toEqual(['name', 'phone']);
    expect(wrong({ name: '123' })).toEqual(['name']);
    expect(wrong({ email: 'ana@' })).toEqual(['email']);
    expect(wrong({ email: 'ana@exemplo.com' })).toEqual([]);
    expect(wrong({ email: 'ana@' }, { email: 'off' })).toEqual([]);
    expect(wrong({ birthDate: '08/01/2030' }, { birth_date: 'optional' })).toEqual(['birth_date']);
    expect(wrong({ birthDate: '07/01/2030' }, { birth_date: 'optional' })).toEqual([]);
    expect(wrong({ birthDate: '31/02/2000' }, { birth_date: 'optional' })).toEqual(['birth_date']);
    expect(wrong({ notes: ' ' }, { notes: 'required', email: 'required' })).toEqual(['email', 'notes']);
    expect(wrong({ payment: null })).toEqual(['payment_method']);
  });

  it('formata o celular enquanto digita, inclusive colado com +55', () => {
    const type = (text: string) => Array.from(text).reduce((value, char) => maskPhone(value + char, value), '');
    expect(type('11955550142')).toBe('(11) 95555-0142');
    expect(type('1133334444')).toBe('(11) 3333-4444');
    expect(type('+5511955550142')).toBe('(11) 95555-0142');
    expect(type('011955550142')).toBe('(11) 95555-0142');
    expect(maskPhone('+55 11 95555-0142', '')).toBe('(11) 95555-0142');
    expect(maskPhone('5511955550142', '')).toBe('(11) 95555-0142');
    // DDD 55, com um dígito a mais
    expect(type('559999988887')).toBe('(55) 99999-8888');
  });

  it('formata o nascimento e deixa apagar', () => {
    expect(maskBirthDate('01022000')).toBe('01/02/2000');
    expect(maskBirthDate('01/')).toBe('01');
  });
});

describe('serviços', () => {
  it('agrupa por categoria, com os sem categoria em "Outros", no fim', () => {
    const [corte, barba, cor] = answers.company.services;
    const groups = groupByCategory([{ ...cor, category: 'Outros' }, barba, corte]);
    expect(groups.map((group) => [group.name, group.services.map((service) => service.name)])).toEqual([
      ['Cabelo', ['Corte']], ['Outros', ['Coloração', 'Barba']],
    ]);
  });

  it('soma preços sem erro de centavos e esconde quando desligado', () => {
    const services = [0.1, 0.2].map((price, i) => ({ ...answers.company.services[0], id: `${i}`, price }));
    expect(totalsOf(companyWith({ services }), ['0', '1'])).toEqual({ price: 0.3, minutes: 60 });
    expect(totalsOf(companyWith({ services, rules: { show_prices: false } }), ['0'])).toEqual({ price: null, minutes: 30 });
  });
});

describe('textos', () => {
  it('escreve preço, duração, nomes e iniciais', () => {
    expect(formatPrice(1234.5)).toBe('R$ 1.234,50');
    expect([30, 60, 95, 0].map(formatDuration)).toEqual(['30 min', '1 h', '1 h 35 min', '0 min']);
    expect(joinNames(['a', 'b', 'c'])).toBe('a, b e c');
    expect(['Barbearia Navalha', 'Zé', ' ', 'Salão da Ana & Cia'].map(initialsOf)).toEqual(['BN', 'Z', '', 'SC']);
  });
});

describe('dados do dono', () => {
  it('TDD-29: link perigoso ou de outro site não vira link', () => {
    expect(socialLink('instagram', '@navalha')).toBe('https://www.instagram.com/navalha');
    expect(socialLink('instagram', 'instagram.com/navalha')).toBe('https://instagram.com/navalha');
    expect(socialLink('facebook', 'https://www.facebook.com/profile.php?id=1')).toBe('https://www.facebook.com/profile.php?id=1');
    const refused = ['javascript:alert(1)', 'https://golpe.com/navalha', 'https://instagram.com@golpe.com/x', 'https://instagram.com.golpe.com/x', 'data:text/html,x', 'https://instagram.com', '', ' '];
    expect(refused.map((value) => socialLink('instagram', value))).toEqual(refused.map(() => null));
    expect(['http://x/a.png', 'javascript:x', 'data:image/svg+xml,x', null].map(safeImage)).toEqual([null, null, null, null]);
    expect(companyLinks({ ...company, email: 'a@b.com?bcc=x@y.com', phone: 'abc', address: ' ' })).toMatchObject({ email: null, phone: null, address: null });
  });

  it('TDD-29: cor inválida usa a padrão, e o texto fica sempre legível', () => {
    expect(themeFrom('red;background:url(x)').color).toBe('#0b1b2b');
    expect(themeFrom(null).color).toBe('#0b1b2b');
    ['#8f2d2a', '#e0a100', '#ffffff', '#000000', '#c2417c', '#FFFF00', '#808080'].forEach((color) => {
      const theme = themeFrom(color);
      expect(contrastRatio(theme.color, theme.onColor)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.text, '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.text, theme.soft)).toBeGreaterThanOrEqual(4.5);
    });
  });
});

describe('evento do calendário', () => {
  const { booking } = answers.booking;

  it('TDD-30: data e hora certas nas duas opções, sem o link do agendamento', () => {
    const url = new URL(googleCalendarUrl(booking));
    expect(url.origin).toBe('https://calendar.google.com');
    expect(url.searchParams.get('dates')).toBe('20300108T130000Z/20300108T133000Z');
    expect(url.searchParams.get('text')).toBe('Corte - Navalha');
    const file = calendarFile(booking);
    expect(file).toContain('DTSTART:20300108T130000Z\r\nDTEND:20300108T133000Z\r\n');
    expect(file).toContain('LOCATION:Rua das Flores\\, 120\\, São Paulo\\, SP\r\n');
    expect(url.href + file).not.toMatch(/agendamento#|localhost/);
  });

  it('TDD-30: texto do dono não quebra o arquivo', () => {
    const name = `A;B,C\\D\nBEGIN:VALARM ${'ção '.repeat(40)}`;
    const lines = calendarFile({ ...booking, company: { ...company, name } }).split('\r\n');
    expect(lines.filter((line) => line.startsWith('BEGIN:'))).toEqual(['BEGIN:VCALENDAR', 'BEGIN:VEVENT']);
    expect(Math.max(...lines.map((line) => new TextEncoder().encode(line).length))).toBeLessThanOrEqual(75);
  });
});

describe('código do agendamento', () => {
  it('tem 43 caracteres aceitos pelo banco e não se repete', () => {
    const codes = Array.from({ length: 200 }, newBookingCode);
    expect(codes.every(isBookingCode)).toBe(true);
    expect(new Set(codes).size).toBe(200);
  });
});
