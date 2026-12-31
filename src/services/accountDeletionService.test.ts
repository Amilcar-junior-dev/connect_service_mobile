import { supabase } from '~/lib/supabase';

import { AccountPurgingError, accountDeletionService } from './accountDeletionService';

const rpc = jest.fn();

beforeEach(() => {
  rpc.mockReset();
  Object.assign(supabase, { rpc });
});

it('[TDD-10] diferencia a limpeza em andamento das outras falhas ao desistir', async () => {
  rpc.mockResolvedValueOnce({ error: { code: 'CT001', message: 'x' } });
  await expect(accountDeletionService.cancelDeletion()).rejects.toBeInstanceOf(AccountPurgingError);
  rpc.mockResolvedValueOnce({ error: { code: '500', message: 'x' } });
  await expect(accountDeletionService.cancelDeletion()).rejects.not.toBeInstanceOf(AccountPurgingError);
  rpc.mockResolvedValueOnce({ error: null });
  await expect(accountDeletionService.cancelDeletion()).resolves.toBeUndefined();
});

it.each([
  ['getPurgeDate', 'account_purge_date'],
  ['countFutureAppointments', 'account_future_appointments'],
  ['requestDeletion', 'request_account_deletion'],
] as const)('[TDD-09] %s chama a função do banco e não esconde o erro', async (method, name) => {
  rpc.mockResolvedValueOnce({ data: 'resposta', error: null });
  await expect(accountDeletionService[method]()).resolves.toBe('resposta');
  expect(rpc).toHaveBeenCalledWith(name);
  rpc.mockResolvedValueOnce({ data: null, error: new Error('sem rede') });
  await expect(accountDeletionService[method]()).rejects.toThrow('sem rede');
});
