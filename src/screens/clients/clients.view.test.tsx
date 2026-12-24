import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { clientService } from '~/services/clientService';
import { useClientStore } from '~/store/useClientStore';
import { useModalStore } from '~/store/useModalStore';

import { ClientsScreen } from './clients.view';

jest.mock('~/services/clientService', () => ({ clientService: { fetchClients: jest.fn() } }));

const fetchClients = clientService.fetchClients as jest.Mock;
const ana = { id: '1', name: 'Ana', phone: '11911111111' };

describe('ClientsScreen', () => {
  beforeEach(() => {
    useClientStore.setState({ clients: [], hasLoadError: false });
    useModalStore.getState().closeModal();
  });

  it('[TDD-35] mostra o erro ao carregar e permite tentar novamente', async () => {
    fetchClients.mockRejectedValueOnce(new Error('sem rede')).mockResolvedValueOnce([ana]);
    await render(<ClientsScreen />);

    expect(await screen.findByText('Não foi possível carregar clientes')).toBeTruthy();
    expect(screen.queryByText('Nenhum cliente encontrado.')).toBeNull();

    await fireEvent.press(screen.getByText('Tentar novamente'));
    expect(await screen.findByText('Ana')).toBeTruthy();
    expect(screen.getByText('(11) 91111-1111')).toBeTruthy();
  });

  it('[TDD-36] mostra a lista vazia quando a busca não encontra ninguém', async () => {
    fetchClients.mockResolvedValue([ana]);
    await render(<ClientsScreen />);
    await screen.findByText('Ana');

    await fireEvent.changeText(screen.getByPlaceholderText('Buscar por nome ou telefone'), 'Zeca');

    expect(await screen.findByText('Nenhum cliente encontrado.')).toBeTruthy();
    expect(screen.queryByText('Ana')).toBeNull();
  });

  it('[TDD-39] aciona WhatsApp, ligação e perfil a partir do card', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    fetchClients.mockResolvedValue([ana]);
    await render(<ClientsScreen />);
    await screen.findByText('Ana');

    await fireEvent.press(screen.getByLabelText('Abrir WhatsApp de Ana'));
    await fireEvent.press(screen.getByLabelText('Ligar para Ana'));
    expect(openURL.mock.calls).toEqual([['whatsapp://send?phone=5511911111111'], ['tel:11911111111']]);
    expect(useModalStore.getState().activeModal).toBeNull();

    await act(async () => fireEvent.press(screen.getByText('Ana')));
    expect(useModalStore.getState().activeModal).toBe('CLIENT_PROFILE');
  });
});
