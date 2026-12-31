import { supabase } from '~/lib/supabase';
import { bumpAccountVersion } from '~/store/accountVersion';

import { companyService } from './companyService';
import { employeeService } from './employeeService';
import { scheduleBlockService } from './scheduleBlockService';

type Result = { data: unknown; error: unknown };

/** Imita a consulta encadeada do Supabase. A busca da empresa sempre responde "company-1". */
function mockTables(result: Result, onCompanyLookup?: () => void) {
  const calls: [string, ...unknown[]][] = [];
  const rpc = jest.fn(async () => ({ data: null, error: result.error }));
  Object.assign(supabase, { rpc });
  (supabase.from as jest.Mock).mockImplementation((table: string) => {
    const isLookup = table === 'companies';
    const query: Record<string, unknown> = {};
    for (const method of ['select', 'insert', 'update', 'delete', 'eq', 'is', 'gte', 'order', 'single', 'maybeSingle']) {
      query[method] = (...args: unknown[]) => {
        if (!isLookup) calls.push([method, ...args]);
        return query;
      };
    }
    query.then = (resolve: (value: Result) => void) => {
      if (isLookup) onCompanyLookup?.();
      resolve(isLookup ? { data: { id: 'company-1' }, error: null } : result);
    };
    return query;
  });
  return { calls, rpc };
}

const row = {
  id: 'e1', name: 'Bruno', phone: null, avatar_url: null, active: true,
  is_owner: false, all_services: false, working_hours: null,
};
const ok = { data: { id: 'e1' }, error: null };
const updates: [string, () => Promise<void>, object][] = [
  ['dados', () => employeeService.updateProfile('e1', { name: 'Bruno' }), { name: 'Bruno' }],
  ['horário', () => employeeService.updateHours('e1', null), { working_hours: null }],
  ['situação', () => employeeService.setActive('e1', false), { active: false }],
];
const createBruno = () => employeeService.createEmployee({ name: 'Bruno', phone: null, avatar_url: null });
const setServices = () => employeeService.setServices({ id: 'e1', all: false, serviceIds: ['s1'] });

it('[TDD-24] serviço excluído, que só fica inativo, não conta na lista', async () => {
  const link = (service_id: string, active: boolean) => ({ service_id, services: { active } });
  mockTables({ data: [{ ...row, employee_services: [link('s1', false), link('s2', true)] }], error: null });
  await expect(employeeService.fetchEmployees()).resolves.toEqual([{ ...row, service_ids: ['s2'] }]);
  mockTables({ data: [{ ...row, employee_services: [link('s1', false)] }], error: null });
  await expect(employeeService.fetchEmployees()).resolves.toEqual([{ ...row, service_ids: [] }]);
});

it('[TDD-08] lista a equipe da empresa, com o dono primeiro', async () => {
  const { calls } = mockTables({ data: [{ ...row, employee_services: [{ service_id: 's1', services: { active: true } }] }], error: null });
  await expect(employeeService.fetchEmployees()).resolves.toEqual([{ ...row, service_ids: ['s1'] }]);
  expect(calls).toContainEqual(['eq', 'company_id', 'company-1']);
  expect(calls.filter(([method]) => method === 'order')).toEqual([
    ['order', 'is_owner', { ascending: false }],
    ['order', 'name', { ascending: true }],
  ]);
});

it('[TDD-08] cria na empresa da conta', async () => {
  const { calls } = mockTables({ data: row, error: null });
  await expect(createBruno()).resolves.toEqual({ ...row, service_ids: [] });
  expect(calls[0]).toEqual(['insert', { name: 'Bruno', phone: null, avatar_url: null, company_id: 'company-1' }]);
});

it.each(updates)('[TDD-09] %s: grava só a própria coluna, e nenhuma linha é falha', async (_name, run, columns) => {
  const { calls } = mockTables(ok);
  await run();
  expect(calls[0]).toEqual(['update', columns]);
  expect(calls).toContainEqual(['eq', 'id', 'e1']);
  expect(calls).toContainEqual(['eq', 'company_id', 'company-1']);
  mockTables({ data: null, error: null });
  await expect(run()).rejects.toThrow('Nenhum profissional');
});

it('[TDD-09] serviços: usa a função do banco e repassa a falha', async () => {
  const { rpc } = mockTables(ok);
  await setServices();
  expect(rpc).toHaveBeenCalledWith('set_employee_services', { p_employee_id: 'e1', p_all: false, p_service_ids: ['s1'] });
  mockTables({ data: null, error: new Error('recusado') });
  await expect(setServices()).rejects.toThrow('recusado');
});

it.each([...updates.map(([name, run]) => [name, run] as const), ['cadastro', createBruno] as const, ['serviços', setServices] as const])(
  '[TDD-10] %s: nada é gravado se a conta mudar na consulta da empresa',
  async (_name, run) => {
    const { calls, rpc } = mockTables(ok, bumpAccountVersion);
    await expect(run()).rejects.toThrow('A conta mudou');
    expect(calls).toEqual([]);
    expect(rpc).not.toHaveBeenCalled();
  }
);

it('[TDD-12] folgas do profissional não se misturam com as da empresa', async () => {
  const list = mockTables({ data: [], error: null });
  await scheduleBlockService.fetchBlocks('2027-01-01', 'e1');
  expect(list.calls).toContainEqual(['eq', 'employee_id', 'e1']);
  expect(list.calls.some(([method]) => method === 'is')).toBe(false);
  const company = mockTables({ data: [], error: null });
  await scheduleBlockService.fetchBlocks('2027-01-01');
  expect(company.calls).toContainEqual(['is', 'employee_id', null]);
  const create = mockTables({ data: {}, error: null });
  const block = { start_date: '2027-01-10', end_date: '2027-01-10', start_time: null, end_time: null, reason: null };
  await scheduleBlockService.createBlock(block, 'e1');
  expect(create.calls[0]).toEqual(['insert', { ...block, company_id: 'company-1', employee_id: 'e1' }]);
});

it('[TDD-15] envia a foto para a pasta da equipe', async () => {
  mockTables(ok);
  const upload = jest.fn(async (path: string) => ({ data: { path }, error: null }));
  Object.assign(supabase, {
    storage: { from: () => ({ upload, getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn/${path}` } }) }) },
  });
  await expect(companyService.uploadImage({ kind: 'employee', base64: btoa('x') })).resolves.toMatch(
    /^https:\/\/cdn\/company-1\/employees\/employee-\d+\.jpg$/
  );
});
