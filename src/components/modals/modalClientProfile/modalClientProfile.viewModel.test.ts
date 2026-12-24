import { act, renderHook } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';

import { Client } from '~/models/client.model';
import { clientService } from '~/services/clientService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useClientStore } from '~/store/useClientStore';
import { useModalStore } from '~/store/useModalStore';
import { useToastStore } from '~/store/useToastStore';

import { useModalClientProfileViewModel } from './modalClientProfile.viewModel';

jest.mock('~/services/clientService', () => ({ clientService: { deleteClient: jest.fn() } }));

const deleteClient = clientService.deleteClient as jest.Mock;
const ana: Client = { id: '1', name: 'Ana', phone: '11911111111', birth_date: '10/05/1990' };

const setup = async (client: Client = ana) =>
  (await renderHook(() => useModalClientProfileViewModel({ client }))).result;

async function confirmDelete() {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const vm = await setup();
  vm.current.handleDelete();
  expect(deleteClient).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0][2];
  await act(async () => buttons?.find((button) => button.text === 'Excluir')?.onPress?.());
}

describe('useModalClientProfileViewModel', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 22), doNotFake: ['queueMicrotask', 'setImmediate', 'nextTick'] });
    useClientStore.setState({ clients: [ana] });
    useModalStore.getState().openModal('CLIENT_PROFILE', { client: ana });
    useToastStore.setState({ visible: false, description: '' });
  });

  afterEach(() => jest.useRealTimers());

  it('[TDD-40] mostra telefone formatado e idade', async () => {
    const vm = await setup();
    expect(vm.current.phoneLabel).toBe('(11) 91111-1111');
    expect(vm.current.birthDateLabel).toBe('10/05/1990 (36 anos)');
  });

  it('[TDD-40] não inventa idade sem nascimento ou com data inválida', async () => {
    expect((await setup({ ...ana, birth_date: null })).current.birthDateLabel).toBeNull();
    expect((await setup({ ...ana, birth_date: '1990' })).current.birthDateLabel).toBe('1990');
  });

  it('[TDD-41] pede confirmação, exclui, tira da lista e fecha', async () => {
    deleteClient.mockResolvedValue(undefined);
    await confirmDelete();

    expect(deleteClient).toHaveBeenCalledWith('1');
    expect(useClientStore.getState().clients).toEqual([]);
    expect(useModalStore.getState().activeModal).toBeNull();
  });

  it('[TDD-41] mantém o cliente e avisa quando a exclusão falha', async () => {
    deleteClient.mockRejectedValue(new Error('sem rede'));
    await confirmDelete();

    expect(useClientStore.getState().clients).toEqual([ana]);
    expect(useModalStore.getState().activeModal).toBe('CLIENT_PROFILE');
    expect(useToastStore.getState()).toMatchObject({
      visible: true,
      description: 'Não foi possível excluir o cliente',
    });
  });

  it('[TDD-42] abre a edição com o mesmo cliente', async () => {
    const vm = await setup();
    vm.current.handleEdit();
    expect(useModalStore.getState()).toMatchObject({ activeModal: 'CLIENT', modalData: { client: ana } });
  });

  it('[TDD-18] aciona WhatsApp e ligação pelo perfil', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const vm = await setup();
    await vm.current.handleWhatsApp();
    await vm.current.handlePhoneCall();
    expect(openURL.mock.calls).toEqual([['whatsapp://send?phone=5511911111111'], ['tel:11911111111']]);
  });

  it('[TDD-48] não fecha outra modal quando a exclusão termina atrasada', async () => {
    let finish: () => void = () => {};
    deleteClient.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { result, unmount } = await renderHook(() => useModalClientProfileViewModel({ client: ana }));
    result.current.handleDelete();
    await act(async () => {
      alert.mock.calls[0][2]?.find((button) => button.text === 'Excluir')?.onPress?.();
    });
    expect(result.current.isDeleting).toBe(true);

    await unmount();
    useModalStore.getState().openModal('SERVICE');
    await act(async () => finish());

    expect(useModalStore.getState().activeModal).toBe('SERVICE');
    expect(useClientStore.getState().clients).toEqual([]);
  });

  it('[TDD-61] não altera a lista da conta nova quando uma exclusão termina atrasada', async () => {
    deleteClient.mockImplementation(async () => bumpAccountVersion());
    await confirmDelete();
    expect(useClientStore.getState().clients).toEqual([ana]);
    expect(useToastStore.getState().visible).toBe(false);
  });

  it('[TDD-62] o fim da animação do perfil não fecha a edição que já abriu', async () => {
    const { result, unmount } = await renderHook(() => useModalClientProfileViewModel({ client: ana }));
    const { handleClosed } = result.current;
    result.current.handleEdit();
    await unmount();
    handleClosed();
    expect(useModalStore.getState().activeModal).toBe('CLIENT');
  });
});
