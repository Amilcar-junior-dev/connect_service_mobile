import { formatPhone, isValidPhone, normalizePhone } from '@app/phone';

import type { Company } from '~/models/page.model';

import { initialsOf } from './format';

const HOSTS = {
  instagram: ['instagram.com', 'www.instagram.com'],
  facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com'],
};

/** Aceita "@nome", "nome" ou o endereço completo, e só leva para a própria rede. */
export function socialLink(network: keyof typeof HOSTS, value: string | null): string | null {
  const text = value?.trim();
  if (!text) return null;
  if (/^@?[\w.-]+$/.test(text) && !HOSTS[network].includes(text.toLowerCase())) {
    return `https://www.${network}.com/${text.replace(/^@/, '')}`;
  }
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    const isSafe = HOSTS[network].includes(url.hostname) && !url.username && !url.port && url.pathname.length > 1;
    return isSafe ? `https://${url.hostname}${url.pathname}${url.search}` : null;
  } catch {
    return null;
  }
}

/** Só imagem por https. */
export const safeImage = (value: string | null | undefined): string | null =>
  value && /^https:\/\//i.test(value) ? value : null;

export const fullAddress = (company: Company): string =>
  [company.address, company.city, company.state].map((part) => part?.trim()).filter(Boolean).join(', ');

export interface CompanyLinks {
  address: { label: string; href: string } | null;
  phone: { label: string; href: string } | null;
  email: { label: string; href: string } | null;
  instagram: string | null;
  facebook: string | null;
}

export function companyLinks(company: Company): CompanyLinks {
  const address = company.address?.trim();
  const email = company.email?.trim();
  return {
    address: address
      ? { label: address, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress(company))}` }
      : null,
    phone: isValidPhone(company.phone)
      ? { label: formatPhone(company.phone), href: `tel:+55${normalizePhone(company.phone)}` }
      : null,
    email: email && /^[^\s@?&]+@[^\s@?&]+$/.test(email) ? { label: email, href: `mailto:${email}` } : null,
    instagram: socialLink('instagram', company.instagram),
    facebook: socialLink('facebook', company.facebook),
  };
}

/** Imagens do topo. Sem logo, entram as iniciais. */
export const headerOf = (company: Company) => ({
  cover: safeImage(company.cover_url),
  logo: safeImage(company.logo_url),
  initials: initialsOf(company.name),
});
