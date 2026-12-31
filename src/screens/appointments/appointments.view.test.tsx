import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Client } from '~/models/client.model';
import { useModalStore } from '~/store/useModalStore';

import ApointmentScreen from './appointments.view';

jest.mock('~/services/clientService', () => ({ clientService: { fetchClients: jest.fn(async () => []) } }));
jest.mock('~/services/serviceCatalogService', () => ({
  serviceCatalogService: { fetchServices: jest.fn(async () => []) },
}));

describe('Tela de Agendamentos', () => {
  it('[TDD-08] dia sugerido sem hora aparece como campo por preencher', async () => {
    await render(<ApointmentScreen initialDate="2099-01-15" requestId="1" />);
    const text = await screen.findByText('15/01/2099, escolha a hora');
    expect(text.props.className).toContain('text-muted');
    expect(text.props.className).not.toContain('text-ink');
  });

  it('[TDD-55] cadastra um cliente pelo botão e o mostra selecionado', async () => {
    await render(<ApointmentScreen />);
    expect(screen.queryByText('Ana Carolina')).toBeNull();

    await fireEvent.press(screen.getByTestId('select-Cliente-action'));
    const { activeModal, modalData } = useModalStore.getState();
    expect(activeModal).toBe('CLIENT');

    const client: Client = { id: '1', name: 'Ana Carolina', phone: '11911111111' };
    await act(async () => (modalData?.onClientCreated as (created: Client) => void)(client));
    expect(await screen.findByText('Ana Carolina')).toBeTruthy();
  });
});
