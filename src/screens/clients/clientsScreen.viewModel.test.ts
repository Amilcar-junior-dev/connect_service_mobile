import { act, renderHook } from '@testing-library/react-native';

import { Client } from '~/models/client.model';
import { clientService } from '~/services/clientService';
import { useClientStore } from '~/store/useClientStore';
import { useModalStore } from '~/store/useModalStore';
import { useToastStore } from '~/store/useToastStore';

import { SEARCH_DELAY_MS, useClientsScreenViewModel } from './clientsScreen.viewModel';

jest.mock('~/services/clientService', () => ({ clientService: { fetchClients: jest.fn() } }));

const fetchClients = clientService.fetchClients as jest.Mock;
const clients: Client[] = [
  { id: '1', name: 'Ana Carolina', phone: '11911111111' },
  { id: '2', name: 'Bruno 2', phone: '21922222222' },
  { id: '3', name: 'Mariana', phone: '31933333333' },
];

describe('useClientsScreenViewModel', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    fetchClients.mockResolvedValue(clients);
    useClientStore.setState({ clients: [], hasLoadError: false });
    useToastStore.setState({ visible: false, description: '' });
  });

  afterEach(() => jest.useRealTimers());

  const setup = async () => {
    const { result } = await renderHook(() => useClientsScreenViewModel());
    const names = () => result.current.clients.map((c) => c.name);
    const search = async (text: string, wait = SEARCH_DELAY_MS) => {
      await act(async () => result.current.setSearch(text));
      await act(async () => jest.advanceTimersByTime(wait));
    };
    return { vm: result, names, search };
  };

  it('[TDD-10] busca os clientes ao abrir a tela', async () => {
    const { vm, names } = await setup();
    expect(names()).toEqual(['Ana Carolina', 'Bruno 2', 'Mariana']);
    expect(vm.current.total).toBe(3);
  });

  it('[TDD-11] filtra por nome só depois da espera', async () => {
    const { vm, names, search } = await setup();

    await search('ANA', SEARCH_DELAY_MS - 1);
    expect(names()).toHaveLength(3);

    await act(async () => jest.advanceTimersByTime(1));
    expect(names()).toEqual(['Ana Carolina', 'Mariana']);
    expect(vm.current.total).toBe(3);
  });

  it('[TDD-11] reinicia a espera a cada letra digitada', async () => {
    const { names, search } = await setup();
    await search('Ana C', SEARCH_DELAY_MS - 1);
    await search('Bruno', SEARCH_DELAY_MS - 1);
    expect(names()).toHaveLength(3);
    await act(async () => jest.advanceTimersByTime(1));
    expect(names()).toEqual(['Bruno 2']);
  });

  it.each(['11911111111', '(11) 91111', '91111-1'])('[TDD-38] encontra o telefone buscando "%s"', async (text) => {
    const { names, search } = await setup();
    await search(text);
    expect(names()).toEqual(['Ana Carolina']);
  });

  it('[TDD-38] não confunde número no nome com telefone', async () => {
    const { names, search } = await setup();
    await search('Bruno 2');
    expect(names()).toEqual(['Bruno 2']);
  });

  it('[TDD-12] pull-to-refresh busca de novo e controla o indicador', async () => {
    const { vm, names } = await setup();
    fetchClients.mockClear();
    let finish: (value: Client[]) => void = () => {};
    fetchClients.mockReturnValue(new Promise((resolve) => (finish = resolve)));

    let refresh = Promise.resolve();
    await act(async () => {
      refresh = vm.current.onRefresh();
    });
    expect(fetchClients).toHaveBeenCalledTimes(1);
    expect(vm.current.isRefreshing).toBe(true);

    await act(async () => {
      finish([clients[1]]);
      await refresh;
    });
    expect(vm.current.isRefreshing).toBe(false);
    expect(names()).toEqual(['Bruno 2']);
  });

  it('[TDD-37] mantém a lista e avisa quando a atualização falha', async () => {
    const { vm, names } = await setup();
    fetchClients.mockRejectedValue(new Error('sem rede'));
    await act(async () => vm.current.onRefresh());

    expect(names()).toHaveLength(3);
    expect(vm.current.showLoadError).toBe(false);
    expect(useToastStore.getState()).toMatchObject({
      visible: true,
      description: 'Não foi possível atualizar os clientes',
    });
  });

  it('[TDD-12b] abre o cadastro e o perfil', async () => {
    const { vm } = await setup();
    vm.current.onAddClient();
    expect(useModalStore.getState().activeModal).toBe('CLIENT');

    vm.current.onClientPress(clients[0]);
    expect(useModalStore.getState()).toMatchObject({
      activeModal: 'CLIENT_PROFILE',
      modalData: { client: clients[0] },
    });
  });
});
