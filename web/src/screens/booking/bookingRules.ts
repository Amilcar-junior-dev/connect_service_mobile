import type { Booking, Page } from '~/models/page.model';
import type { BookingSummary } from '~/utils/bookingSummary';
import { asksEmployee, canAdd, doesAll, pickServices, type Totals } from '~/utils/catalog';
import { longDate, minutesBefore, nowInBrasilia } from '~/utils/date';
import { EMPTY_DETAILS, type Details } from '~/utils/fields';
import { formatDuration, formatPrice, joinNames, PAYMENT_LABELS } from '~/utils/format';

export const STEP = { services: 0, schedule: 1, details: 2 } as const;

export interface Choices {
  serviceIds: string[];
  /** Vazio é "Sem preferência". */
  employeeId: string | null;
  date: string | null;
  time: string | null;
  details: Details;
}

export const initialChoices = (page: Page, serviceId: string | null): Choices => ({
  serviceIds: serviceId && canAdd(page, [], serviceId) && pickServices(page, [serviceId]).length ? [serviceId] : [],
  employeeId: null,
  date: null,
  time: null,
  details: EMPTY_DETAILS,
});

/** Última etapa que as escolhas atuais permitem abrir. */
export const lastStepFor = (choices: Choices): number => {
  if (!choices.serviceIds.length) return STEP.services;
  return choices.date && choices.time ? STEP.details : STEP.schedule;
};

export const employeeNameOf = (page: Page, id: string | null): string =>
  page.employees.find((employee) => employee.id !== undefined && employee.id === id)?.name ?? '';

export const canServe = (page: Page, employeeId: string, serviceIds: string[]): boolean =>
  asksEmployee(page) && page.employees.some((employee) => employee.id === employeeId && doesAll(employee, serviceIds));

/** Ajusta as escolhas ao que a empresa oferece agora. O que foi digitado continua. */
export function reconcile(choices: Choices, page: Page): Choices {
  const serviceIds = choices.serviceIds.reduce<string[]>(
    (kept, id) => (pickServices(page, [id]).length && canAdd(page, kept, id) ? [...kept, id] : kept), []);
  const isSame = serviceIds.length === choices.serviceIds.length;
  const { payment } = choices.details;
  return {
    serviceIds,
    employeeId: choices.employeeId && canServe(page, choices.employeeId, serviceIds) ? choices.employeeId : null,
    date: isSame ? choices.date : null,
    time: isSame ? choices.time : null,
    details: { ...choices.details, payment: payment && page.rules.payment_methods.includes(payment) ? payment : null },
  };
}

/** "Janaina não faz barba" */
export function cannotServeText(page: Page, employeeId: string, serviceIds: string[]): string {
  const employee = page.employees.find((item) => item.id === employeeId);
  if (!employee) return '';
  const missing = pickServices(page, serviceIds).filter((service) => !employee.services.includes(service.id));
  return `${employee.name} não faz ${joinNames(missing.map((service) => service.name.toLowerCase()))}.`;
}

export function changedText(before: Totals, after: Totals): string {
  const parts: string[] = [];
  if (before.price !== null && after.price !== null && before.price !== after.price) {
    parts.push(`O valor mudou de ${formatPrice(before.price)} para ${formatPrice(after.price)}.`);
  }
  if (before.minutes !== after.minutes) {
    parts.push(`A duração mudou de ${formatDuration(before.minutes)} para ${formatDuration(after.minutes)}.`);
  }
  return parts.join(' ') || 'Os serviços foram atualizados.';
}

/** Se o que o banco gravou é o que está na tela. */
export function isSameBooking(booking: Booking, choices: Choices, page: Page): boolean {
  const names = (list: { name: string }[]) => list.map((item) => item.name).sort().join('|');
  const employee = employeeNameOf(page, choices.employeeId);
  return (
    booking.date === choices.date &&
    booking.start === choices.time &&
    names(booking.services) === names(pickServices(page, choices.serviceIds)) &&
    (!page.rules.payment_methods.length || booking.payment_method === choices.details.payment) &&
    (!employee || !booking.employee || booking.employee === employee)
  );
}

/** Até quando dá para cancelar pela página. Passou do prazo, avisa antes de confirmar. */
export function cancelRule(page: Page, date: string, time: string): { until: string; isOver: boolean } {
  const until = minutesBefore(date, time, page.rules.cancel_deadline_minutes);
  return { until, isOver: nowInBrasilia() >= until };
}

interface SummaryParams {
  page: Page;
  choices: Choices;
  totals: Totals;
  step: number;
}

export function summaryOf({ page, choices, totals, step }: SummaryParams): BookingSummary {
  const services = pickServices(page, choices.serviceIds).map((service) => service.name);
  const { payment } = choices.details;
  const rows = [{ label: 'Serviços', lines: services.length ? services : ['Nenhum ainda'] }];
  if (totals.minutes) rows.push({ label: 'Duração', lines: [formatDuration(totals.minutes)] });
  if (step > STEP.services && asksEmployee(page)) {
    rows.push({ label: 'Profissional', lines: [employeeNameOf(page, choices.employeeId) || 'Sem preferência'] });
  }
  if (step > STEP.services && choices.date && choices.time) {
    rows.push({ label: 'Data e hora', lines: [`${longDate(choices.date)}, às ${choices.time}`] });
  }
  if (step === STEP.details && payment) {
    rows.push({ label: 'Pagamento', lines: [`${PAYMENT_LABELS[payment]}, no estabelecimento`] });
  }
  return { rows, total: totals.price && services.length ? formatPrice(totals.price) : null };
}
