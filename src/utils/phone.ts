/** Devolve só os dígitos do telefone (DDD + número), sem o código do Brasil. */
export function normalizePhone(value?: string | null): string {
  const digits = (value ?? '').replace(/\D/g, '');
  const hasCountryCode = digits.startsWith('55') && (digits.length === 12 || digits.length === 13);
  return hasCountryCode ? digits.slice(2) : digits;
}

export function isValidPhone(value?: string | null): boolean {
  // Nenhum DDD brasileiro tem zero
  return /^[1-9]{2}\d{8,9}$/.test(normalizePhone(value));
}

/** Formata para exibição. Se o número estiver incompleto, devolve o valor original. */
export function formatPhone(value?: string | null): string {
  const digits = normalizePhone(value);
  const match = digits.match(/^(\d{2})(\d{4,5})(\d{4})$/);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : (value ?? '');
}
