import { supabase } from '~/lib/supabase';
import { bumpAccountVersion } from '~/store/accountVersion';

import { bookingInboxService } from './bookingInboxService';

const calls: [string, ...unknown[]][] = [];
let results: { data: unknown; error: unknown }[] = [];
let onLookup: () => void = () => undefined;

const chain = (table: string): unknown =>
  new Proxy({}, {
    get: (_target, method: string) => {
      if (method === 'then') {
        const result = results.shift() ?? { data: [], error: null };
        return (resolve: (value: unknown) => void) => resolve(result);
      }
      return (...args: unknown[]) => {
        if (method === 'single') {
          onLookup();
          return Promise.resolve({ data: { id: 'c1' }, error: null });
        }
        calls.push([`${table}.${method}`, ...args]);
        return chain(table);
      };
    },
  });

const row = (id: string, extra: object = {}) => ({
  id, client_id: 'k1', employee_id: 'e1', appointment_date: '2027-01-05', start_time: '10:00:00', end_time: '10:30:00', status: 'confirmed',
  source: 'link', created_at: '2027-01-02T10:00:00+00:00', link_canceled_at: null,
  clients: { name: 'Ana' }, employees: { name: 'Bruno' }, appointment_services: [], ...extra,
});

beforeEach(() => {
  calls.length = 0;
  results = [];
  onLookup = () => undefined;
  jest.mocked(supabase.from).mockImplementation(((table: string) => chain(table)) as never);
});

it('[TDD-10] junta novos e cancelados, um aviso por agendamento, do mais novo para o mais antigo', async () => {
  const canceled = row('a2', { status: 'canceled', created_at: '2027-01-03T08:00:00+00:00', link_canceled_at: '2027-01-04T09:00:00.5+00:00' });
  results = [
    { data: [canceled, row('a1')], error: null },
    { data: [canceled, row('a3', { status: 'canceled', link_canceled_at: '2027-01-04T09:00:00.52+00:00' })], error: null },
    { data: { booking_seen_at: '2027-01-01T00:00:00+00:00' }, error: null },
  ];
  const inbox = await bookingInboxService.fetchInbox('2026-12-05T00:00:00.000Z');
  expect(inbox.seenAt).toBe('2027-01-01T00:00:00+00:00');
  expect(inbox.entries.map(({ kind, at, appointment }) => [appointment.id, kind, at])).toEqual([
    ['a3', 'canceled', '2027-01-04T09:00:00.52+00:00'],
    ['a2', 'canceled', '2027-01-04T09:00:00.5+00:00'],
    ['a1', 'created', '2027-01-02T10:00:00+00:00'],
  ]);
  expect(inbox.entries[2].appointment).toMatchObject({ client_name: 'Ana', start_time: '10:00' });
  expect(calls).toEqual(expect.arrayContaining([
    ['appointments.eq', 'company_id', 'c1'],
    ['appointments.eq', 'source', 'link'],
    ['appointments.gte', 'created_at', '2026-12-05T00:00:00.000Z'],
    ['appointments.gte', 'link_canceled_at', '2026-12-05T00:00:00.000Z'],
    ['appointments.order', 'created_at', { ascending: false }],
    ['appointments.order', 'link_canceled_at', { ascending: false }],
    ['appointments.limit', 50],
  ]));
  // O código do link do cliente nunca é buscado
  expect(JSON.stringify(calls)).not.toContain('manage_hash');
});

it('[TDD-10] mostra até 50 avisos', async () => {
  const many = Array.from({ length: 50 }, (_item, index) => row(`n${index}`));
  const canceled = many.map((item, index) => ({ ...item, id: `c${index}`, status: 'canceled', link_canceled_at: '2027-01-04T09:00:00+00:00' }));
  results = [{ data: many, error: null }, { data: canceled, error: null }, { data: { booking_seen_at: null }, error: null }];
  const { entries } = await bookingInboxService.fetchInbox('2026-12-05T00:00:00.000Z');
  expect(entries).toHaveLength(50);
  expect(entries.every(({ kind }) => kind === 'canceled')).toBe(true);
});

it.each([0, 1, 2])('[TDD-10] falha em qualquer das buscas é falha (%i)', async (index) => {
  results = [{ data: [], error: null }, { data: [], error: null }, { data: { booking_seen_at: null }, error: null }];
  results[index] = { data: null, error: { message: 'x' } };
  await expect(bookingInboxService.fetchInbox('2026-12-05T00:00:00.000Z')).rejects.toEqual({ message: 'x' });
});

it('[TDD-34] marca como visto sem nunca voltar no tempo', async () => {
  await bookingInboxService.markSeen('2027-01-04T09:00:00.52+00:00');
  expect(calls).toEqual([
    ['companies.select', 'id'],
    ['companies.eq', 'owner_id', 'user-1'],
    ['companies.update', { booking_seen_at: '2027-01-04T09:00:00.52+00:00' }],
    ['companies.eq', 'id', 'c1'],
    ['companies.or', 'booking_seen_at.is.null,booking_seen_at.lt."2027-01-04T09:00:00.52+00:00"'],
  ]);
  results = [{ data: null, error: { message: 'x' } }];
  await expect(bookingInboxService.markSeen('2027-01-04T09:00:00+00:00')).rejects.toEqual({ message: 'x' });
});

it('[TDD-34] não marca na empresa de outra conta', async () => {
  onLookup = bumpAccountVersion;
  await expect(bookingInboxService.markSeen('2027-01-04T09:00:00+00:00')).rejects.toThrow('A conta mudou');
  expect(calls.some(([name]) => name === 'companies.update')).toBe(false);
});
