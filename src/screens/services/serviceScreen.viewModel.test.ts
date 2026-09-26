import { renderHook, act, waitFor } from '@testing-library/react-native';
import { Clipboard } from 'react-native';

import { serviceCatalogService } from '~/services/serviceCatalogService';
import { companyService } from '~/services/companyService';
import { useServiceStore } from '~/store/useServiceStore';
import { toast } from '~/store/useToastStore';

import { useServiceScreenViewModel } from './serviceScreen.viewModel';

jest.mock('react-native', () => ({
  Clipboard: {
    setString: jest.fn(),
  },
}));

jest.mock('~/services/serviceCatalogService', () => ({
  serviceCatalogService: {
    fetchServices: jest.fn(),
  },
}));

jest.mock('~/services/companyService', () => ({
  companyService: {
    getCompanyByOwner: jest.fn(),
  },
}));

jest.mock('~/store/useToastStore', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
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
    (companyService.getCompanyByOwner as jest.Mock).mockResolvedValueOnce({ slug: 'my-slug' });

    const { result } = await renderHook(() => useServiceScreenViewModel());

    await waitFor(() => {
      expect(serviceCatalogService.fetchServices).toHaveBeenCalled();
    });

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
    (companyService.getCompanyByOwner as jest.Mock).mockResolvedValueOnce({ slug: 'my-slug' });

    const { result } = await renderHook(() => useServiceScreenViewModel());

    await waitFor(() => {
      expect(result.current.filteredServices).toHaveLength(2);
    });

    await act(async () => {
      result.current.setSearchTerm('Degradê');
    });

    expect(result.current.filteredServices).toHaveLength(1);
    expect(result.current.filteredServices[0].service_name).toBe('Corte Degradê');
  });

  describe('[TDD-14] Compartilhamento de links', () => {
    it('deve copiar o link da página de agendamento usando o slug da empresa', async () => {
      (serviceCatalogService.fetchServices as jest.Mock).mockResolvedValueOnce([]);
      (companyService.getCompanyByOwner as jest.Mock).mockResolvedValueOnce({ slug: 'barbearia-do-ze' });

      const { result } = await renderHook(() => useServiceScreenViewModel());

      await waitFor(() => {
        expect(companyService.getCompanyByOwner).toHaveBeenCalled();
      });

      await act(async () => {
        result.current.handleShareCompanyLink();
      });

      expect(Clipboard.setString).toHaveBeenCalledWith('https://connectservice.com.br/barbearia-do-ze');
      expect(toast.success).toHaveBeenCalledWith('Link da página de agendamento copiado! (Disponível em breve)');
    });

    it('deve copiar o link do serviço específico usando o slug da empresa', async () => {
      (serviceCatalogService.fetchServices as jest.Mock).mockResolvedValueOnce([]);
      (companyService.getCompanyByOwner as jest.Mock).mockResolvedValueOnce({ slug: 'salao-da-maria' });

      const { result } = await renderHook(() => useServiceScreenViewModel());

      await waitFor(() => {
        expect(companyService.getCompanyByOwner).toHaveBeenCalled();
      });

      await act(async () => {
        result.current.handleShareServiceLink('srv-123');
      });

      expect(Clipboard.setString).toHaveBeenCalledWith('https://connectservice.com.br/salao-da-maria?service=srv-123');
      expect(toast.success).toHaveBeenCalledWith('Link do serviço copiado! (Disponível em breve)');
    });
    
    it('deve usar o slug padrao caso empresa nao possua slug', async () => {
      (serviceCatalogService.fetchServices as jest.Mock).mockResolvedValueOnce([]);
      (companyService.getCompanyByOwner as jest.Mock).mockResolvedValueOnce({});

      const { result } = await renderHook(() => useServiceScreenViewModel());

      await waitFor(() => {
        expect(companyService.getCompanyByOwner).toHaveBeenCalled();
      });

      await act(async () => {
        result.current.handleShareCompanyLink();
      });

      expect(Clipboard.setString).toHaveBeenCalledWith('https://connectservice.com.br/agendamento');
    });
  });
});

