import { act, fireEvent, screen } from '@testing-library/react-native';

import { useModalStore } from '~/store/useModalStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { GlobalModalManager } from './GlobalModalManager';

jest.mock('~/services/clientService', () => ({ clientService: {} }));

describe('GlobalModalManager', () => {
  it('[TDD-59] abre o perfil e troca para a edição com os dados do cliente', async () => {
    await renderWithProviders(<GlobalModalManager />);
    const client = { id: '1', name: 'Ana Carolina', phone: '11911111111' };
    await act(async () => useModalStore.getState().openModal('CLIENT_PROFILE', { client }));
    expect(screen.getByText('Perfil do Cliente')).toBeTruthy();
    expect(screen.getByText('(11) 91111-1111')).toBeTruthy();

    await fireEvent.press(screen.getByText('Editar Dados'));
    expect(screen.queryByText('Perfil do Cliente')).toBeNull();
    expect(screen.getByText('Editar Cliente')).toBeTruthy();
    expect(screen.getByPlaceholderText('Nome do cliente').props.value).toBe('Ana Carolina');
  });
});
