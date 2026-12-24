import { renderHook, act } from '@testing-library/react-native';

import { serviceCatalogService } from '~/services/serviceCatalogService';

import { useModalNewServiceViewModel } from './modalNewService.viewModel';

jest.mock('~/services/serviceCatalogService', () => ({
  serviceCatalogService: {
    fetchCategories: jest.fn(),
    createCategory: jest.fn(),
    createService: jest.fn(),
    uploadServiceImage: jest.fn(),
  },
}));

jest.mock('~/hooks/useImagePicker', () => ({
  useImagePicker: () => ({
    pickImage: jest.fn().mockResolvedValue({ uri: 'file:///test.jpg', base64: undefined }),
  }),
}));

describe('useModalNewServiceViewModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('deve carregar as categorias do Supabase ao inicializar o modal', async () => {
    const mockCategories = [
      { id: 'cat-1', company_id: 'comp-1', name: 'Barbearia', created_at: '2026-01-01' },
      { id: 'cat-2', company_id: 'comp-1', name: 'Estética', created_at: '2026-01-01' },
    ];

    (serviceCatalogService.fetchCategories as jest.Mock).mockResolvedValueOnce(mockCategories);

    const { result } = await renderHook(() => useModalNewServiceViewModel());

    await act(async () => {});

    expect(result.current.categories).toEqual([
      { id: 'cat-1', label: 'Barbearia' },
      { id: 'cat-2', label: 'Estética' },
    ]);
  });

  it('deve criar uma nova categoria no Supabase e selecioná-la no formulário', async () => {
    (serviceCatalogService.fetchCategories as jest.Mock).mockResolvedValueOnce([]);
    (serviceCatalogService.createCategory as jest.Mock).mockResolvedValueOnce({
      id: 'cat-new',
      company_id: 'comp-1',
      name: 'Massagem',
      created_at: '2026-01-01',
    });

    const { result } = await renderHook(() => useModalNewServiceViewModel());

    await act(async () => {
      result.current.categoryMethods.setValue('new_category_name', 'Massagem');
    });

    await act(async () => {
      await result.current.handleCreateCategory();
    });

    expect(serviceCatalogService.createCategory).toHaveBeenCalledWith('Massagem');
    expect(result.current.categories).toContainEqual({
      id: 'cat-new',
      label: 'Massagem',
    });
  });

  it('deve submeter o formulário calculando duration_minutes consolidado e salvando no Supabase', async () => {
    (serviceCatalogService.fetchCategories as jest.Mock).mockResolvedValueOnce([]);
    (serviceCatalogService.createService as jest.Mock).mockResolvedValueOnce({
      id: 'srv-1',
      company_id: 'comp-1',
      category_id: 'cat-1',
      name: 'Corte Degradê',
      description: 'Corte tesoura e máquina',
      price: 60,
      duration_minutes: 90,
      color: '#189143',
      cover_image_url: null,
      active: true,
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
    });

    const { result } = await renderHook(() => useModalNewServiceViewModel());

    await act(async () => {
      result.current.methods.setValue('service_name', 'Corte Degradê');
      result.current.methods.setValue('description_service', 'Corte tesoura e máquina');
      result.current.methods.setValue('category', { id: 'cat-1', label: 'Barbearia' });
      result.current.methods.setValue('time_hours', 1);
      result.current.methods.setValue('time_minuts', 30);
      result.current.methods.setValue('service_value', 'R$ 60,00');
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(serviceCatalogService.createService).toHaveBeenCalledWith({
      name: 'Corte Degradê',
      description: 'Corte tesoura e máquina',
      price: 60,
      duration_minutes: 90,
      color: '#969E9E',
      category_id: 'cat-1',
      cover_image_url: undefined,
    });
  });

  it('não deve chamar uploadServiceImage se coverImage não for informada', async () => {
    (serviceCatalogService.fetchCategories as jest.Mock).mockResolvedValueOnce([]);
    (serviceCatalogService.createService as jest.Mock).mockResolvedValueOnce({
      id: 'srv-1',
      company_id: 'comp-1',
      category_id: 'cat-1',
      name: 'Corte Degradê',
      description: 'Corte tesoura e máquina',
      price: 60,
      duration_minutes: 90,
      color: '#189143',
      cover_image_url: null,
      active: true,
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
    });

    const { result } = await renderHook(() => useModalNewServiceViewModel());

    await act(async () => {
      result.current.methods.setValue('service_name', 'Corte Degradê');
      result.current.methods.setValue('description_service', 'Corte tesoura e máquina');
      result.current.methods.setValue('category', { id: 'cat-1', label: 'Barbearia' });
      result.current.methods.setValue('time_hours', 1);
      result.current.methods.setValue('time_minuts', 30);
      result.current.methods.setValue('service_value', 'R$ 60,00');
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(serviceCatalogService.uploadServiceImage).not.toHaveBeenCalled();
    expect(serviceCatalogService.createService).toHaveBeenCalledWith(
      expect.objectContaining({
        cover_image_url: undefined,
      })
    );
  });

  it('deve chamar uploadServiceImage se coverImage local for informada e repassar para createService', async () => {
    (serviceCatalogService.fetchCategories as jest.Mock).mockResolvedValueOnce([]);
    (serviceCatalogService.uploadServiceImage as jest.Mock).mockResolvedValueOnce('https://mock.url/comp-1/services/mock.jpg');
    (serviceCatalogService.createService as jest.Mock).mockResolvedValueOnce({
      id: 'srv-1',
      company_id: 'comp-1',
      category_id: 'cat-1',
      name: 'Corte Degradê',
      description: 'Corte tesoura e máquina',
      price: 60,
      duration_minutes: 90,
      color: '#189143',
      cover_image_url: 'https://mock.url/comp-1/services/mock.jpg',
      active: true,
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
    });

    const { result } = await renderHook(() => useModalNewServiceViewModel());

    await act(async () => {
      await result.current.handleSelectOrEditImage(); // isso vai setar 'file:///test.jpg'
      result.current.methods.setValue('service_name', 'Corte Degradê');
      result.current.methods.setValue('description_service', 'Corte tesoura e máquina');
      result.current.methods.setValue('category', { id: 'cat-1', label: 'Barbearia' });
      result.current.methods.setValue('time_hours', 1);
      result.current.methods.setValue('time_minuts', 30);
      result.current.methods.setValue('service_value', 'R$ 60,00');
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(serviceCatalogService.uploadServiceImage).toHaveBeenCalledWith('file:///test.jpg', undefined);
    expect(serviceCatalogService.createService).toHaveBeenCalledWith(
      expect.objectContaining({
        cover_image_url: 'https://mock.url/comp-1/services/mock.jpg',
      })
    );
  });

  it('[TDD-10] não deve chamar createService se service_value for R$ 0,00', async () => {
    const { result } = await renderHook(() => useModalNewServiceViewModel());

    await act(async () => {
      result.current.methods.setValue('service_name', 'Corte Degradê');
      result.current.methods.setValue('description_service', 'Corte tesoura e máquina');
      result.current.methods.setValue('category', { id: 'cat-1', label: 'Barbearia' });
      result.current.methods.setValue('time_hours', 1);
      result.current.methods.setValue('time_minuts', 30);
      result.current.methods.setValue('service_value', 'R$ 0,00');
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(serviceCatalogService.createService).not.toHaveBeenCalled();
  });

  it('[TDD-11] não deve chamar createService se duração for zerada ou exceder 12h', async () => {
    const { result } = await renderHook(() => useModalNewServiceViewModel());

    // Test zero duration
    await act(async () => {
      result.current.methods.setValue('service_name', 'Corte Degradê');
      result.current.methods.setValue('description_service', 'Corte tesoura e máquina');
      result.current.methods.setValue('category', { id: 'cat-1', label: 'Barbearia' });
      result.current.methods.setValue('time_hours', 0);
      result.current.methods.setValue('time_minuts', 0);
      result.current.methods.setValue('service_value', 'R$ 60,00');
    });

    await act(async () => {
      await result.current.onSubmit();
    });
    expect(serviceCatalogService.createService).not.toHaveBeenCalled();

    // Test duration > 12h
    await act(async () => {
      result.current.methods.setValue('time_hours', 13);
      result.current.methods.setValue('time_minuts', 0);
    });

    await act(async () => {
      await result.current.onSubmit();
    });
    expect(serviceCatalogService.createService).not.toHaveBeenCalled();
  });

  it('[TDD-12] não deve chamar createCategory se categoria já existe (case-insensitive)', async () => {
    const mockCategories = [
      { id: 'cat-1', company_id: 'comp-1', name: 'barbearia', created_at: '2026-01-01' },
    ];
    (serviceCatalogService.fetchCategories as jest.Mock).mockResolvedValueOnce(mockCategories);

    const { result } = await renderHook(() => useModalNewServiceViewModel());

    await act(async () => {}); // loadCategories

    await act(async () => {
      result.current.categoryMethods.setValue('new_category_name', 'Barbearia');
    });

    await act(async () => {
      await result.current.handleCreateCategory();
    });

    expect(serviceCatalogService.createCategory).not.toHaveBeenCalled();
  });
});
