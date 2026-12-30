import { vi } from 'vitest';

import type { Booking, BookResult, CancelResult, Page, PageResult, SlotsResult } from '~/models/page.model';

import saved from './banco.json';

/** Respostas reais das funções, gravadas por `supabase/tests/rodar.sh`. */
export const answers = saved as unknown as {
  company: { ok: true } & Page;
  company_closed_options: { ok: true } & Page;
  company_not_found: PageResult;
  slots: Extract<SlotsResult, { ok: true }>;
  slots_none: SlotsResult;
  slots_service_unavailable: SlotsResult;
  slots_employee_unavailable: SlotsResult;
  book: Extract<BookResult, { ok: true }>;
  book_already: Extract<BookResult, { ok: true }>;
  book_slot_taken: BookResult;
  book_changed: Extract<BookResult, { reason: 'changed' }>;
  book_fields: BookResult;
  book_limit: BookResult;
  book_invalid: BookResult;
  book_service_unavailable: BookResult;
  book_employee_unavailable: BookResult;
  booking: { ok: true; booking: Booking };
  booking_not_found: { ok: false; reason: 'not_found' };
  booking_after_deadline: { ok: true; booking: Booking };
  booking_past: { ok: true; booking: Booking };
  cancel: CancelResult;
  cancel_too_late: CancelResult;
  cancel_closed: CancelResult;
};

type Params = Record<string, unknown>;
/** Resposta fixa ou calculada. `'offline'` é sem internet. */
type Answer = unknown | ((params: Params) => unknown);

export const CORTE = 'c0000000-0000-4000-8000-000000000001';
export const BRUNO = 'e0000000-0000-4000-8000-000000000001';
export const JANAINA = 'e0000000-0000-4000-8000-000000000002';
export const CODE = 'r1_'.padEnd(43, 'x');

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Empresa real com mudanças pontuais nas regras, nos serviços ou nos profissionais. */
export function companyWith(changes: Omit<Partial<Page>, 'rules' | 'company'> & { rules?: Partial<Page['rules']>; company?: Partial<Page['company']> }) {
  const page = copy(answers.company);
  return { ...page, ...changes, rules: { ...page.rules, ...changes.rules }, company: { ...page.company, ...changes.company } };
}

export function fakeDatabase(initial: Record<string, Answer> = {}) {
  const table: Record<string, Answer> = {
    page_company: answers.company,
    page_slots: answers.slots,
    page_book: answers.book,
    page_booking: answers.booking_not_found,
    page_cancel: answers.cancel,
    ...initial,
  };
  const calls: { name: string; params: Params }[] = [];
  const requests: { url: string; init: RequestInit }[] = [];

  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    requests.push({ url, init });
    const name = url.split('/').pop() ?? '';
    const params = JSON.parse(String(init.body)) as Params;
    calls.push({ name, params });
    const answer = table[name];
    const value = await (typeof answer === 'function' ? (answer as (sent: Params) => unknown)(params) : answer);
    if (value === 'offline') throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify(value), { status: 200 });
  });

  return {
    calls,
    requests,
    callsTo: (name: string) => calls.filter((call) => call.name === name).map((call) => call.params),
    answer: (name: string, value: Answer) => {
      table[name] = value;
    },
  };
}

/** Resposta que só chega quando o teste mandar. */
export function pendingAnswer() {
  let finish: (value: unknown) => void = () => undefined;
  const promise = new Promise<unknown>((resolve) => {
    finish = resolve;
  });
  return { promise, finish: (value: unknown) => finish(value) };
}
