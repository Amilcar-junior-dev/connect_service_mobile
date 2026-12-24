import { act, renderHook } from '@testing-library/react-native';

import { Client } from '~/models/client.model';
import { clientService } from '~/services/clientService';
import { serviceCatalogService } from '~/services/serviceCatalogService';
import { useClientStore } from '~/store/useClientStore';
import { useModalStore } from '~/store/useModalStore';
import { useServiceStore } from '~/store/useServiceStore';
import { useToastStore } from '~/store/useToastStore';

import { useAppointmentViewModel } from './appointmentsViewModel';

jest.mock('~/services/clientService', () => ({ clientService: { fetchClients: jest.fn() } }));
jest.mock('~/services/serviceCatalogService', () => ({ serviceCatalogService: { fetchServices: jest.fn() } }));

const ana: Client = { id: '1', name: 'Ana', phone: '11911111111' };

describe('useAppointmentViewModel', () => {
  beforeEach(() => {
    useClientStore.setState({ clients: [] });
    useServiceStore.setState({ services: [] });
    useToastStore.setState({ visible: false, description: '' });
    (clientService.fetchClients as jest.Mock).mockResolvedValue([ana]);
    (serviceCatalogService.fetchServices as jest.Mock).mockResolvedValue([
      { id: 's1', name: 'Corte', price: 50, duration_minutes: 90 },
    ]);
  });

  it('[TDD-43] carrega clientes e serviços ao abrir a tela', async () => {
    await renderHook(() => useAppointmentViewModel());

    expect(useClientStore.getState().clients).toEqual([ana]);
    expect(useServiceStore.getState().services).toEqual([
      expect.objectContaining({ id: 's1', service_name: 'Corte', time_hours: 1, time_minuts: 30 }),
    ]);
    expect(useToastStore.getState().visible).toBe(false);
  });

  it('[TDD-43] avisa quando não consegue carregar', async () => {
    (serviceCatalogService.fetchServices as jest.Mock).mockRejectedValue(new Error('sem rede'));
    await renderHook(() => useAppointmentViewModel());
    expect(useToastStore.getState()).toMatchObject({
      visible: true,
      description: 'Não foi possível atualizar clientes e serviços',
    });
  });

  it('[TDD-44] seleciona o cliente recém-cadastrado', async () => {
    const { result } = await renderHook(() => useAppointmentViewModel());
    result.current.handleNewClient();

    const { activeModal, modalData } = useModalStore.getState();
    expect(activeModal).toBe('CLIENT');
    await act(async () => (modalData?.onClientCreated as (client: Client) => void)(ana));

    expect(result.current.methods.getValues('client')).toMatchObject({ id: '1', label: 'Ana' });
  });
});
