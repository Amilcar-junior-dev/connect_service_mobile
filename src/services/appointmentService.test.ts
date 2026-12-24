import { supabase } from '~/lib/supabase';
import { bumpAccountVersion } from '~/store/accountVersion';

import { appointmentService } from './appointmentService';

const calls: [string, ...unknown[]][] = [];
let results: { data: unknown; error: unknown }[] = [];

const chain = (table: string): unknown =>
  new Proxy(
    {},
    {
      get: (_target, method: string) => {
        if (method === 'then') {
          const result = results.shift() ?? { data: [], error: null };
          return (resolve: (value: unknown) => void) => resolve(result);
        }
        return (...args: unknown[]) => {
          if (method === 'single') return Promise.resolve({ data: { id: 'c1' }, error: null });
          calls.push([`${table}.${method}`, ...args]);
          return chain(table);
        };
      },
    }
  );

const row = {
  id: 'a1', client_id: 'k1', employee_id: 'e1', appointment_date: '2027-01-05', start_time: '10:00:00', end_time: '10:30:00',
  status: 'confirmed', total_price: 40, original_price: 50, payment_method: null, notes: null, updated_at: 'v1',
};
const joined = { ...row, clients: { name: 'Ana' }, employees: { name: 'Bruno' }, appointment_services: [] };

beforeEach(() => {
  calls.length = 0;
  results = [];
  jest.mocked(supabase.from).mockImplementation(((table: string) => chain(table)) as never);
  Object.assign(supabase, { rpc: jest.fn() });
});

it('[TDD-08] lista só da empresa da conta, no período, com nomes e hora curta', async () => {
  results = [{ data: [joined], error: null }];
  await expect(appointmentService.fetchAppointments({ from: '2027-01-01', to: '2027-01-31', onlyOpen: true })).resolves.toEqual([
    { ...row, start_time: '10:00', end_time: '10:30', client_name: 'Ana', employee_name: 'Bruno', services: [] },
  ]);
  expect(calls).toEqual(expect.arrayContaining([
    ['appointments.eq', 'company_id', 'c1'],
    ['appointments.gte', 'appointment_date', '2027-01-01'],
    ['appointments.lte', 'appointment_date', '2027-01-31'],
    ['appointments.in', 'status', ['pending', 'confirmed']],
  ]));
});

it('[TDD-08] busca além das 1000 linhas que o Supabase devolve por vez', async () => {
  results = [{ data: Array(1000).fill(joined), error: null }, { data: [joined], error: null }];
  await expect(appointmentService.fetchAppointments({})).resolves.toHaveLength(1001);
  expect(calls.filter(([name]) => name === 'appointments.range').map(([, ...args]) => args)).toEqual([[0, 999], [1000, 1999]]);
});

const input = {
  id: 'a1', updatedAt: 'v1', price: 50, minutes: 30, clientId: 'k1', employeeId: 'e1', date: '2027-01-05', startTime: '10:00', serviceIds: ['s1'], total: 40, notes: null,
};

it('[TDD-08] grava tudo em uma operação, com o valor ajustado', async () => {
  jest.mocked(supabase.rpc).mockResolvedValue({ data: 'a1', error: null } as never);
  await expect(appointmentService.save(input)).resolves.toBe('a1');
  expect(supabase.rpc).toHaveBeenCalledWith('save_appointment', {
    p_id: 'a1', p_updated_at: 'v1', p_price: 50, p_minutes: 30, p_company_id: 'c1', p_client_id: 'k1', p_employee_id: 'e1', p_date: '2027-01-05', p_start: '10:00',
    p_service_ids: ['s1'], p_total: 40, p_notes: null, p_allow_conflict: false,
  });
  jest.mocked(supabase.rpc).mockResolvedValue({ data: null, error: { code: 'AG001' } } as never);
  await expect(appointmentService.save(input)).rejects.toMatchObject({ code: 'AG001' });
});

it('[TDD-08] não grava se a conta mudar durante a operação', async () => {
  const saving = appointmentService.save(input);
  bumpAccountVersion();
  await expect(saving).rejects.toThrow('A conta mudou');
  expect(supabase.rpc).not.toHaveBeenCalled();
});

it('[TDD-13] só muda a situação que estava na tela', async () => {
  results = [{ data: { id: 'a1' }, error: null }];
  await appointmentService.changeStatus({ id: 'a1', updatedAt: 'v1', from: 'confirmed', to: 'completed', paymentMethod: 'pix', total: 45 });
  expect(calls).toEqual(expect.arrayContaining([
    ['appointments.update', expect.objectContaining({ status: 'completed', payment_method: 'pix', total_price: 45 })],
    ['appointments.eq', 'company_id', 'c1'],
    ['appointments.eq', 'status', 'confirmed'],
    ['appointments.eq', 'updated_at', 'v1'],
  ]));
  results = [{ data: null, error: null }];
  await expect(appointmentService.changeStatus({ id: 'a1', updatedAt: 'v1', from: 'confirmed', to: 'canceled' })).rejects.toMatchObject({ code: 'AG004' });
});
