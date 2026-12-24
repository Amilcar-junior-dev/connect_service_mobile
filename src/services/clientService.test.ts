import { supabase } from '~/lib/supabase';
import { bumpAccountVersion } from '~/store/accountVersion';

import { clientService } from './clientService';

jest.mock('~/lib/supabase', () => ({
  supabase: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
    storage: { from: jest.fn() },
  },
}));

const COMPANY_ID = 'company-456';

type Result = { data: unknown; error: unknown };

/** Imita a consulta encadeada do Supabase: todo método devolve ela mesma e o await devolve o resultado. */
function createQuery(result: Result) {
  const query: Record<string, jest.Mock> & { then?: unknown } = {};
  for (const method of ['select', 'insert', 'update', 'eq', 'neq', 'order', 'single']) {
    query[method] = jest.fn(() => query);
  }
  query.then = (resolve: (value: Result) => void) => resolve(result);
  return query;
}

function mockClientsTable(result: Result) {
  const clients = createQuery(result);
  const companies = createQuery({ data: { id: COMPANY_ID }, error: null });
  (supabase.from as jest.Mock).mockImplementation((table) => (table === 'companies' ? companies : clients));
  return clients;
}

describe('clientService', () => {
  const saved = { id: 'client-1', name: 'Ana', phone: '11988887777', company_id: COMPANY_ID, active: true };

  beforeEach(() => {
    (supabase.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
  });

  it('[TDD-01] fetchClients retorna clientes ativos da empresa', async () => {
    const table = mockClientsTable({ data: [saved], error: null });

    await expect(clientService.fetchClients()).resolves.toEqual([saved]);

    expect(table.eq).toHaveBeenCalledWith('company_id', COMPANY_ID);
    expect(table.eq).toHaveBeenCalledWith('active', true);
    expect(table.order).toHaveBeenCalledWith('name', { ascending: true });
  });

  it('[TDD-02] createClient insere novo cliente com company_id', async () => {
    const table = mockClientsTable({ data: saved, error: null });

    await expect(clientService.createClient({ name: 'Ana', phone: '11988887777' })).resolves.toEqual(saved);

    expect(table.insert).toHaveBeenCalledWith(
      expect.objectContaining({ company_id: COMPANY_ID, name: 'Ana', phone: '11988887777', active: true })
    );
  });

  it('[TDD-03] updateClient altera só os campos enviados, dentro da empresa', async () => {
    const table = mockClientsTable({ data: saved, error: null });

    await clientService.updateClient('client-1', { name: 'Ana', avatar_url: null });

    expect(table.update).toHaveBeenCalledWith({ name: 'Ana', avatar_url: null, updated_at: expect.any(String) });
    expect(table.eq).toHaveBeenCalledWith('id', 'client-1');
    expect(table.eq).toHaveBeenCalledWith('company_id', COMPANY_ID);
  });

  it('[TDD-04] deleteClient faz soft-delete (active: false)', async () => {
    const table = mockClientsTable({ data: [{ id: 'client-1' }], error: null });

    await clientService.deleteClient('client-1');

    expect(table.update).toHaveBeenCalledWith({ active: false, updated_at: expect.any(String) });
    expect(table.eq).toHaveBeenCalledWith('id', 'client-1');
    expect(table.eq).toHaveBeenCalledWith('company_id', COMPANY_ID);
  });

  it('[TDD-26] deleteClient falha se nenhum registro for alterado', async () => {
    mockClientsTable({ data: [], error: null });
    await expect(clientService.deleteClient('client-1')).rejects.toThrow('Cliente não encontrado');
  });

  it('[TDD-05] checkPhoneExists compara só dígitos e ignora o próprio cliente na edição', async () => {
    const table = mockClientsTable({ data: [{ id: 'client-2' }], error: null });

    await expect(clientService.checkPhoneExists('(11) 98888-7777', 'client-1')).resolves.toBe(true);

    expect(table.eq).toHaveBeenCalledWith('phone', '11988887777');
    expect(table.eq).toHaveBeenCalledWith('company_id', COMPANY_ID);
    expect(table.eq).toHaveBeenCalledWith('active', true);
    expect(table.neq).toHaveBeenCalledWith('id', 'client-1');
  });

  it('[TDD-05] checkPhoneExists retorna false quando o telefone está livre', async () => {
    const table = mockClientsTable({ data: [], error: null });
    await expect(clientService.checkPhoneExists('11988887777')).resolves.toBe(false);
    expect(table.neq).not.toHaveBeenCalled();
  });

  it('[TDD-05b] uploadClientAvatar envia ArrayBuffer para o bucket company-assets', async () => {
    mockClientsTable({ data: null, error: null });
    const upload = jest.fn().mockResolvedValue({ data: { path: 'foto.jpg' }, error: null });
    const getPublicUrl = jest.fn().mockReturnValue({ data: { publicUrl: 'https://url.com/foto.jpg' } });
    (supabase.storage.from as jest.Mock).mockReturnValue({ upload, getPublicUrl });

    await expect(clientService.uploadClientAvatar('YWJj')).resolves.toBe('https://url.com/foto.jpg');

    expect(supabase.storage.from).toHaveBeenCalledWith('company-assets');
    const [path, body] = upload.mock.calls[0];
    expect(path).toMatch(new RegExp(`^${COMPANY_ID}/clients/.+\\.jpg$`));
    expect(Array.from(new Uint8Array(body))).toEqual([97, 98, 99]);
  });

  it('[TDD-46] cancela a gravação se a conta mudar enquanto descobre a empresa', async () => {
    const table = mockClientsTable({ data: saved, error: null });
    (supabase.auth.getUser as jest.Mock).mockImplementation(async () => {
      bumpAccountVersion();
      return { data: { user: { id: 'user-b' } }, error: null };
    });

    await expect(clientService.createClient({ name: 'Ana', phone: '11988887777' })).rejects.toThrow('A conta mudou');
    await expect(clientService.updateClient('client-1', { name: 'Ana' })).rejects.toThrow('A conta mudou');
    await expect(clientService.deleteClient('client-1')).rejects.toThrow('A conta mudou');
    expect(table.insert).not.toHaveBeenCalled();
    expect(table.update).not.toHaveBeenCalled();
  });
});
