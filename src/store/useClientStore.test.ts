import { Client } from '~/models/client.model';
import { clientService } from '~/services/clientService';

import { mmkvStorage } from './mmkvStorage';
import { useClientStore } from './useClientStore';

jest.mock('~/services/clientService', () => ({ clientService: { fetchClients: jest.fn() } }));

const fetchClients = clientService.fetchClients as jest.Mock;
const ana: Client = { id: '1', name: 'Ana', phone: '11911111111' };
const bruno: Client = { id: '2', name: 'Bruno', phone: '11922222222' };

describe('useClientStore', () => {
  beforeEach(() => useClientStore.getState().clearClients());

  it('[TDD-13] busca clientes e controla o carregamento', async () => {
    fetchClients.mockResolvedValue([ana]);

    const request = useClientStore.getState().fetchClients();
    expect(useClientStore.getState().isLoading).toBe(true);

    await expect(request).resolves.toBe(true);
    expect(useClientStore.getState()).toMatchObject({ clients: [ana], isLoading: false, hasLoadError: false });
  });

  it('[TDD-20] mantém a lista e sinaliza o erro quando a busca falha', async () => {
    useClientStore.setState({ clients: [ana] });
    fetchClients.mockRejectedValue(new Error('sem rede'));

    await expect(useClientStore.getState().fetchClients()).resolves.toBe(false);
    expect(useClientStore.getState()).toMatchObject({ clients: [ana], isLoading: false, hasLoadError: true });
  });

  it('[TDD-21] coloca o cliente novo no topo da lista', () => {
    useClientStore.setState({ clients: [ana] });
    useClientStore.getState().addClient(bruno);
    expect(useClientStore.getState().clients).toEqual([bruno, ana]);
  });

  it('[TDD-51] refaz a busca se um cliente for cadastrado antes da resposta', async () => {
    let finish: (clients: Client[]) => void = () => {};
    fetchClients
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
      .mockResolvedValueOnce([ana, bruno]);

    const request = useClientStore.getState().fetchClients();
    useClientStore.getState().addClient(bruno);
    finish([ana]);
    await request;

    expect(fetchClients).toHaveBeenCalledTimes(2);
    expect(useClientStore.getState()).toMatchObject({ clients: [ana, bruno], isLoading: false });
  });

  it('[TDD-13] atualiza e remove só o cliente indicado', () => {
    useClientStore.setState({ clients: [ana, bruno] });

    useClientStore.getState().updateClient({ ...ana, name: 'Ana Maria' });
    expect(useClientStore.getState().clients).toEqual([{ ...ana, name: 'Ana Maria' }, bruno]);

    useClientStore.getState().removeClient('1');
    expect(useClientStore.getState().clients).toEqual([bruno]);
  });

  it('[TDD-22] descarta o cache gravado pela versão antiga do app', async () => {
    const old = { state: { clients: [{ id: '9', first_name: 'Ana', phone: '' }] }, version: 0 };
    mmkvStorage.setItem('client-storage', JSON.stringify(old));

    await useClientStore.persist.rehydrate();

    expect(useClientStore.getState().clients).toEqual([]);
  });

  it('[TDD-22] mantém o cache da versão atual', async () => {
    mmkvStorage.setItem('client-storage', JSON.stringify({ state: { clients: [ana] }, version: 1 }));
    await useClientStore.persist.rehydrate();
    expect(useClientStore.getState().clients).toEqual([ana]);
  });
});
