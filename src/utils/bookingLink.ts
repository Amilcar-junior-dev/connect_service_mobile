import { Company } from '~/models/company.model';

type BookingLink = { url: string; problem?: undefined } | { url?: undefined; problem: string };

/** Endereço do site, sem barra no fim. Nulo enquanto o site não foi publicado. */
function siteUrl(): string | null {
  const url = (process.env.EXPO_PUBLIC_BOOKING_URL ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/./.test(url) ? url : null;
}

/** Único lugar que monta o link da página, ou diz por que ele não funcionaria. */
export function bookingLink(company: Company | null, serviceId?: string): BookingLink {
  const site = siteUrl();
  if (!site) return { problem: 'O site ainda não foi publicado, então o link não funcionaria.' };
  if (!company) return { problem: 'Não foi possível carregar os dados da empresa.' };
  if (!company.slug) return { problem: 'Defina o endereço da página em "Dados da empresa".' };
  if (!company.booking_page_enabled) return { problem: 'Ligue a página em "Mais" para usar o link.' };
  const page = `${site}/${encodeURIComponent(company.slug)}`;
  return { url: serviceId ? `${page}?service=${encodeURIComponent(serviceId)}` : page };
}
