import { supabase } from '~/lib/supabase';

import { serviceCatalogService } from './serviceCatalogService';

describe('serviceCatalogService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('fetchCategories', () => {
    it('deve retornar a lista de categorias para a empresa do usuário logado', async () => {
      const mockCategories = [
        { id: 'cat-1', company_id: 'comp-1', name: 'Barbearia', created_at: '2026-01-01' },
      ];

      (supabase.auth.getUser as jest.Mock).mockResolvedValueOnce({
        data: { user: { id: 'user-1' } },
        error: null,
      });

      const maybeSingleMock = jest.fn().mockResolvedValueOnce({
        data: { id: 'comp-1' },
        error: null,
      });

      const orderMock = jest.fn().mockResolvedValueOnce({
        data: mockCategories,
        error: null,
      });

      const eqCompanyMock = jest.fn().mockReturnValue({
        order: orderMock,
      });

      const eqOwnerMock = jest.fn().mockReturnValue({
        maybeSingle: maybeSingleMock,
      });

      (supabase.from as jest.Mock).mockImplementation((table: string) => {
        if (table === 'companies') {
          return {
            select: jest.fn().mockReturnValue({
              eq: eqOwnerMock,
            }),
          };
        }
        if (table === 'service_categories') {
          return {
            select: jest.fn().mockReturnValue({
              eq: eqCompanyMock,
            }),
          };
        }
        return {};
      });

      const categories = await serviceCatalogService.fetchCategories();
      expect(categories).toEqual(mockCategories);
    });
  });

  describe('createCategory', () => {
    it('deve inserir uma nova categoria com o company_id do usuário', async () => {
      const mockNewCategory = {
        id: 'cat-2',
        company_id: 'comp-1',
        name: 'Estética',
        created_at: '2026-01-01',
      };

      (supabase.auth.getUser as jest.Mock).mockResolvedValueOnce({
        data: { user: { id: 'user-1' } },
        error: null,
      });

      const maybeSingleMock = jest.fn().mockResolvedValueOnce({
        data: { id: 'comp-1' },
        error: null,
      });

      const singleMock = jest.fn().mockResolvedValueOnce({
        data: mockNewCategory,
        error: null,
      });

      const selectInsertMock = jest.fn().mockReturnValue({
        single: singleMock,
      });

      const insertMock = jest.fn().mockReturnValue({
        select: selectInsertMock,
      });

      (supabase.from as jest.Mock).mockImplementation((table: string) => {
        if (table === 'companies') {
          return {
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: maybeSingleMock,
              }),
            }),
          };
        }
        if (table === 'service_categories') {
          return {
            insert: insertMock,
          };
        }
        return {};
      });

      const category = await serviceCatalogService.createCategory('Estética');
      expect(category).toEqual(mockNewCategory);
      expect(insertMock).toHaveBeenCalledWith({
        company_id: 'comp-1',
        name: 'Estética',
      });
    });
  });

  describe('createService', () => {
    it('deve cadastrar um novo serviço vinculado à empresa', async () => {
      const mockCreatedService = {
        id: 'srv-1',
        company_id: 'comp-1',
        category_id: 'cat-1',
        name: 'Corte Degradê',
        description: 'Corte tesoura e máquina',
        price: 60,
        duration_minutes: 45,
        color: '#189143',
        cover_image_url: null,
        active: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };

      (supabase.auth.getUser as jest.Mock).mockResolvedValueOnce({
        data: { user: { id: 'user-1' } },
        error: null,
      });

      const singleMock = jest.fn().mockResolvedValueOnce({
        data: mockCreatedService,
        error: null,
      });

      const selectMock = jest.fn().mockReturnValue({
        single: singleMock,
      });

      const insertMock = jest.fn().mockReturnValue({
        select: selectMock,
      });

      (supabase.from as jest.Mock).mockImplementation((table: string) => {
        if (table === 'companies') {
          return {
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValueOnce({
                  data: { id: 'comp-1' },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'services') {
          return {
            insert: insertMock,
          };
        }
        return {};
      });

      const service = await serviceCatalogService.createService({
        name: 'Corte Degradê',
        description: 'Corte tesoura e máquina',
        price: 60,
        duration_minutes: 45,
        category_id: 'cat-1',
        color: '#189143',
      });

      expect(service).toEqual(mockCreatedService);
      expect(insertMock).toHaveBeenCalledWith({
        company_id: 'comp-1',
        category_id: 'cat-1',
        name: 'Corte Degradê',
        description: 'Corte tesoura e máquina',
        price: 60,
        duration_minutes: 45,
        color: '#189143',
        cover_image_url: null,
        active: true,
      });
    });
  });

  describe('uploadServiceImage', () => {
    it('deve fazer upload de uma imagem e retornar a URL pública', async () => {
      (supabase.auth.getUser as jest.Mock).mockResolvedValueOnce({
        data: { user: { id: 'user-1' } },
        error: null,
      });

      const maybeSingleMock = jest.fn().mockResolvedValueOnce({
        data: { id: 'comp-1' },
        error: null,
      });

      (supabase.from as jest.Mock).mockImplementation((table: string) => {
        if (table === 'companies') {
          return {
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: maybeSingleMock,
              }),
            }),
          };
        }
        return {};
      });

      global.fetch = jest.fn().mockResolvedValueOnce({
        blob: jest.fn().mockResolvedValueOnce(new Blob()),
      } as unknown as Response);

      const uploadMock = jest.fn().mockResolvedValueOnce({ error: null });
      const getPublicUrlMock = jest.fn().mockReturnValueOnce({
        data: { publicUrl: 'https://mock.url/comp-1/services/mock.jpg' },
      });

      (supabase.storage = {
        from: jest.fn().mockReturnValue({
          upload: uploadMock,
          getPublicUrl: getPublicUrlMock,
        }),
      } as any);

      const url = await serviceCatalogService.uploadServiceImage('file:///fake/path/image.jpg');

      expect(url).toBe('https://mock.url/comp-1/services/mock.jpg');
      expect(uploadMock).toHaveBeenCalled();
    });

    it('deve falhar se usuário não estiver autenticado', async () => {
      (supabase.auth.getUser as jest.Mock).mockResolvedValueOnce({
        data: { user: null },
        error: null,
      });

      await expect(serviceCatalogService.uploadServiceImage('file:///fake/path/image.jpg')).rejects.toThrow('Usuário não autenticado');
    });
  });

  describe('deleteService', () => {
    it('deve realizar soft-delete do serviço (active: false)', async () => {
      const eqMock = jest.fn().mockResolvedValueOnce({ error: null });
      const updateMock = jest.fn().mockReturnValue({
        eq: eqMock,
      });

      (supabase.from as jest.Mock).mockImplementation((table: string) => {
        if (table === 'services') {
          return {
            update: updateMock,
          };
        }
        return {};
      });

      await serviceCatalogService.deleteService('srv-1');

      expect(supabase.from).toHaveBeenCalledWith('services');
      expect(updateMock).toHaveBeenCalledWith({ active: false });
      expect(eqMock).toHaveBeenCalledWith('id', 'srv-1');
    });
  });

  describe('updateService', () => {
    it('deve atualizar um serviço existente', async () => {
      const singleMock = jest.fn().mockResolvedValueOnce({ data: { id: 'srv-1' }, error: null });
      const selectMock = jest.fn().mockReturnValue({ single: singleMock });
      const eqMock = jest.fn().mockReturnValue({ select: selectMock });
      const updateMock = jest.fn().mockReturnValue({ eq: eqMock });

      (supabase.from as jest.Mock).mockImplementation((table) => {
        if (table === 'services') return { update: updateMock };
        return {};
      });

      await serviceCatalogService.updateService('srv-1', { name: 'Novo Nome', price: 100 });
      expect(updateMock).toHaveBeenCalled();
    });
  });

  describe('updateCategory', () => {
    it('deve atualizar o nome da categoria', async () => {
      const singleMock = jest.fn().mockResolvedValueOnce({ data: { id: 'cat-1' }, error: null });
      const selectMock = jest.fn().mockReturnValue({ single: singleMock });
      const eqMock = jest.fn().mockReturnValue({ select: selectMock });
      const updateMock = jest.fn().mockReturnValue({ eq: eqMock });

      (supabase.from as jest.Mock).mockImplementation((table) => {
        if (table === 'service_categories') return { update: updateMock };
        return {};
      });

      await serviceCatalogService.updateCategory('cat-1', 'Novo Nome');
      expect(updateMock).toHaveBeenCalledWith({ name: 'Novo Nome' });
    });
  });

  describe('deleteCategory', () => {
    it('deve excluir a categoria e reatribuir serviços', async () => {
      const eqMockUpdate = jest.fn().mockResolvedValueOnce({ error: null });
      const updateMock = jest.fn().mockReturnValue({ eq: eqMockUpdate });

      const eqMockDelete = jest.fn().mockResolvedValueOnce({ error: null });
      const deleteMock = jest.fn().mockReturnValue({ eq: eqMockDelete });

      (supabase.from as jest.Mock).mockImplementation((table) => {
        if (table === 'services') return { update: updateMock };
        if (table === 'service_categories') return { delete: deleteMock };
        return {};
      });

      await serviceCatalogService.deleteCategory('cat-1');
      expect(updateMock).toHaveBeenCalledWith({ category_id: null });
      expect(deleteMock).toHaveBeenCalled();
    });
  });
});
