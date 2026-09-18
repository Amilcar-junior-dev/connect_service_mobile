import { renderHook, act } from '@testing-library/react-native';

import { serviceCatalogService } from '~/services/serviceCatalogService';
import { useServiceStore } from '~/store/useServiceStore';

import { useServiceScreenViewModel } from './serviceScreen.viewModel';

jest.mock('~/services/serviceCatalogService', () => ({
  serviceCatalogService: {
    fetchServices: jest.fn(),
  },
}));

describe('useServiceScreenViewModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useServiceStore.setState({
      services: [],
    });
  });

  it('deve buscar serviços do Supabase no mount e preencher o store', async () => {
    const mockSupabaseServices = [
      {
        id: 'srv-1',
        company_id: 'comp-1',
        category_id: 'cat-1',
        name: 'Corte Degradê',
        description: 'Corte tesoura',
        price: 50.0,
        duration_minutes: 45,
        color: '#189143',
        cover_image_url: null,
        active: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
        service_categories: { name: 'Barbearia' },
      },
      {
        id: 'srv-2',
        company_id: 'comp-1',
        category_id: null,
        name: 'Serviço Avulso',
        description: 'Sem categoria',
        price: 30.0,
        duration_minutes: 30,
        color: '#000000',
        cover_image_url: null,
        active: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
        service_categories: null,
      },
    ];

    (serviceCatalogService.fetchServices as jest.Mock).mockResolvedValueOnce(mockSupabaseServices);

    const { result } = await renderHook(() => useServiceScreenViewModel());

    await act(async () => {});

    expect(serviceCatalogService.fetchServices).toHaveBeenCalled();
    expect(result.current.initialServices).toHaveLength(2);
    expect(result.current.initialServices[0].category).toBe('Barbearia');
    expect(result.current.initialServices[1].category).toBe('Outros');
  });

  it('deve filtrar os serviços reativamente conforme o termo de busca é alterado', async () => {
    (serviceCatalogService.fetchServices as jest.Mock).mockResolvedValueOnce([
      {
        id: 'srv-1',
        company_id: 'comp-1',
        category_id: 'cat-1',
        name: 'Corte Degradê',
        description: 'Corte tesoura',
        price: 50.0,
        duration_minutes: 45,
        color: '#189143',
        cover_image_url: null,
        active: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
        service_categories: { name: 'Barbearia' },
      },
      {
        id: 'srv-2',
        company_id: 'comp-1',
        category_id: 'cat-2',
        name: 'Limpeza de Pele',
        description: 'Estética',
        price: 100.0,
        duration_minutes: 60,
        color: '#6dc6e3',
        cover_image_url: null,
        active: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
        service_categories: { name: 'Estética' },
      },
    ]);

    const { result } = await renderHook(() => useServiceScreenViewModel());

    await act(async () => {});

    expect(result.current.filteredServices).toHaveLength(2);

    await act(async () => {
      result.current.setSearchTerm('Degradê');
    });

    expect(result.current.filteredServices).toHaveLength(1);
    expect(result.current.filteredServices[0].service_name).toBe('Corte Degradê');
  });
});

