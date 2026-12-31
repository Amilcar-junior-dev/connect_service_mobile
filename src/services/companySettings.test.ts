import { supabase } from '~/lib/supabase';
import { CompanyProfile } from '~/models/company.model';
import { bumpAccountVersion } from '~/store/accountVersion';

import { companyService } from './companyService';
import { scheduleBlockService } from './scheduleBlockService';

type Result = { data: unknown; error: unknown };

/** Imita a consulta encadeada do Supabase. A busca do id da empresa sempre responde "company-1". */
function mockTables(result: Result, onCompanyLookup?: () => void) {
  const calls: [string, ...unknown[]][] = [];
  (supabase.from as jest.Mock).mockImplementation((table: string) => {
    let isLookup = table === 'companies';
    const query: Record<string, unknown> = {};
    const chain = (method: string) => (...args: unknown[]) => {
      if (method === 'update') isLookup = false;
      if (!isLookup) calls.push([method, ...args]);
      return query;
    };
    for (const method of ['select', 'insert', 'update', 'delete', 'eq', 'is', 'gte', 'order', 'single', 'maybeSingle']) {
      query[method] = chain(method);
    }
    query.then = (resolve: (value: Result) => void) => {
      if (isLookup) onCompanyLookup?.();
      resolve(isLookup ? { data: { id: 'company-1' }, error: null } : result);
    };
    return query;
  });
  return calls;
}

const profile: CompanyProfile = {
  company_name: 'Studio Ana', slug: 'studio-ana', about: null, contact_email: null, contact_phone: null,
  address: null, city: null, state: null, zip_code: null, instagram: null, facebook: null,
  primary_color: null, logo_url: null, cover_url: null, avatar_url: null,
};
const rules = { booking_min_notice_minutes: 60, booking_window_days: 30, cancel_deadline_minutes: 0 };
const block = { start_date: '2027-01-10', end_date: '2027-01-15', start_time: null, end_time: null, reason: null };
const ok = { data: { id: 'company-1' }, error: null };

const writes: [string, () => Promise<unknown>][] = [
  ['dados', () => companyService.updateProfile(profile)],
  ['horários', () => companyService.updateHours({})],
  ['regras', () => companyService.updateBookingRules(rules)],
  ['folga excluída', () => scheduleBlockService.deleteBlock('block-1')],
];

it('[TDD-07] grava os dados sem tocar nos horários', async () => {
  const calls = mockTables(ok);
  await expect(companyService.updateProfile(profile)).resolves.toEqual({ id: 'company-1' });
  expect(calls[0]).toEqual(['update', profile]);
  expect(calls[0][1]).not.toHaveProperty('operating_hours');
  expect(calls).toContainEqual(['eq', 'id', 'company-1']);
});

it('[TDD-08] grava só os horários', async () => {
  const calls = mockTables(ok);
  const hours = { segunda: { active: true, startHours: 9, startMinutes: 0, endHours: 18, endMinutes: 0 } };
  await companyService.updateHours(hours);
  expect(calls[0]).toEqual(['update', { operating_hours: hours }]);
  expect(calls).toContainEqual(['eq', 'id', 'company-1']);
});

it.each(writes)('[TDD-09] %s: nenhuma linha alterada é falha', async (name, run) => {
  mockTables({ data: name === 'folga excluída' ? [] : null, error: null });
  await expect(run()).rejects.toThrow();
});

it.each([...writes, ['folga criada', () => scheduleBlockService.createBlock(block)] as (typeof writes)[number]])(
  '[TDD-10] %s: nada é gravado se a conta mudar na consulta da empresa',
  async (_name, run) => {
    const calls = mockTables(ok, bumpAccountVersion);
    await expect(run()).rejects.toThrow('A conta mudou');
    expect(calls).toEqual([]);
  }
);

it('[TDD-10] não envia imagem se a conta mudar na consulta da empresa', async () => {
  mockTables(ok, bumpAccountVersion);
  const upload = jest.fn();
  Object.assign(supabase, { storage: { from: () => ({ upload }) } });
  await expect(companyService.uploadImage({ kind: 'logo', base64: btoa('x') })).rejects.toThrow('A conta mudou');
  expect(upload).not.toHaveBeenCalled();
});

it('[TDD-19] envia o logo para a pasta da empresa', async () => {
  mockTables(ok);
  const upload = jest.fn(async (path: string) => ({ data: { path }, error: null }));
  Object.assign(supabase, {
    storage: { from: () => ({ upload, getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn/${path}` } }) }) },
  });
  await expect(companyService.uploadImage({ kind: 'logo', base64: btoa('x') })).resolves.toMatch(
    /^https:\/\/cdn\/company-1\/branding\/logo-\d+\.jpg$/
  );
});

describe('[TDD-11] folgas sempre filtradas pela empresa', () => {
  it('[TDD-11] lista as que ainda não terminaram', async () => {
    const calls = mockTables({ data: [{ id: 'block-1', ...block }], error: null });
    await expect(scheduleBlockService.fetchBlocks('2027-01-01')).resolves.toHaveLength(1);
    expect(calls).toContainEqual(['eq', 'company_id', 'company-1']);
    expect(calls).toContainEqual(['gte', 'end_date', '2027-01-01']);
  });

  it('[TDD-11] cria na empresa da conta', async () => {
    const calls = mockTables({ data: { id: 'block-1', ...block }, error: null });
    await scheduleBlockService.createBlock(block);
    expect(calls[0]).toEqual(['insert', { ...block, company_id: 'company-1', employee_id: null }]);
  });

  it('[TDD-11] exclui só da empresa da conta', async () => {
    const calls = mockTables({ data: [{ id: 'block-1' }], error: null });
    await scheduleBlockService.deleteBlock('block-1');
    expect(calls).toContainEqual(['eq', 'id', 'block-1']);
    expect(calls).toContainEqual(['eq', 'company_id', 'company-1']);
  });
});
