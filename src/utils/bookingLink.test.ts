import { Company } from '~/models/company.model';

import { bookingLink } from './bookingLink';

const company = { slug: 'studio-ana', booking_page_enabled: true } as Company;
const OLD_URL = process.env.EXPO_PUBLIC_BOOKING_URL;
const setSite = (url: string) => {
  process.env.EXPO_PUBLIC_BOOKING_URL = url;
};

beforeEach(() => setSite('https://site.teste'));
afterAll(() => setSite(OLD_URL ?? ''));

it('[TDD-09] monta o link da página e o de um serviço', () => {
  expect(bookingLink(company)).toEqual({ url: 'https://site.teste/studio-ana' });
  expect(bookingLink(company, 's 1')).toEqual({ url: 'https://site.teste/studio-ana?service=s%201' });
});

it.each(['https://site.teste/', ' https://site.teste// '])('[TDD-09] aceita o endereço do site com barra ou espaço: "%s"', (url) => {
  setSite(url);
  expect(bookingLink(company)).toEqual({ url: 'https://site.teste/studio-ana' });
});

it.each(['', '   ', 'site.teste', 'javascript:alert(1)'])('[TDD-09] sem site publicado, não monta link: "%s"', (url) => {
  setSite(url);
  expect(bookingLink(company)).toEqual({ problem: 'O site ainda não foi publicado, então o link não funcionaria.' });
});

it('[TDD-09] explica quando a página está desligada, sem endereço ou sem empresa', () => {
  const off = { problem: 'Ligue a página em "Mais" para usar o link.' };
  expect(bookingLink({ ...company, booking_page_enabled: false })).toEqual(off);
  // Empresa salva no aparelho antes desta versão
  expect(bookingLink({ slug: 'studio-ana' } as Company)).toEqual(off);
  expect(bookingLink({ ...company, slug: '' })).toEqual({ problem: 'Defina o endereço da página em "Dados da empresa".' });
  expect(bookingLink(null)).toEqual({ problem: 'Não foi possível carregar os dados da empresa.' });
});
