import type { Booking } from '~/models/page.model';

import { longDate } from './date';
import { formatDuration, formatPrice, PAYMENT_LABELS } from './format';

export interface BookingSummary {
  rows: { label: string; lines: string[] }[];
  total: string | null;
}

/** Resumo do que está gravado no banco. */
export function savedSummary(booking: Booking): BookingSummary {
  const minutes = booking.services.reduce((sum, service) => sum + service.minutes, 0);
  const rows = [
    { label: 'Serviços', lines: booking.services.map((service) => service.name) },
    { label: 'Duração', lines: [formatDuration(minutes)] },
  ];
  if (booking.employee) rows.push({ label: 'Profissional', lines: [booking.employee] });
  rows.push({ label: 'Data e hora', lines: [`${longDate(booking.date)}, às ${booking.start}`] });
  if (booking.payment_method) {
    rows.push({ label: 'Pagamento', lines: [`${PAYMENT_LABELS[booking.payment_method]}, no estabelecimento`] });
  }
  return { rows, total: booking.total === null ? null : formatPrice(booking.total) };
}
