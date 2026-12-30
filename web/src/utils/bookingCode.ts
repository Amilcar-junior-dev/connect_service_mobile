/** Código de 256 bits do agendamento, em 43 caracteres que cabem em um link. Só o cliente o tem. */
export function newBookingCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export const isBookingCode = (code: string): boolean => /^[A-Za-z0-9_-]{43}$/.test(code);
