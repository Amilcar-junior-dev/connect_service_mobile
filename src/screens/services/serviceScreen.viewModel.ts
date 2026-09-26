import { useState, useMemo, useCallback, useEffect } from 'react';
import { Clipboard } from 'react-native';

import { Service } from '~/models/service.model';
import { serviceCatalogService } from '~/services/serviceCatalogService';
import { companyService } from '~/services/companyService';
import { useServiceStore } from '~/store/useServiceStore';
import { toast } from '~/store/useToastStore';
import { mapSupabaseAuthError } from '~/utils/errorMapper';

export interface ServiceItem {
  id: string;
  service_name: string;
  description_service: string;
  time_hours: number;
  time_minuts: number;
  service_value: string | number;
  color: string;
  category: string;
  categoryId?: string;
  coverImage?: string;
}

export function useServiceScreenViewModel() {
  const storeServices = useServiceStore((state) => state.services);
  const setServices = useServiceStore((state) => state.setServices);

  const [searchTerm, setSearchTerm] = useState('');
  const [customFiltered, setCustomFiltered] = useState<ServiceItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [companySlug, setCompanySlug] = useState<string | null>(null);

  const loadServices = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      const remoteRecords = await serviceCatalogService.fetchServices();

      const mappedServices: Service[] = remoteRecords.map((rec) => {
        const hours = Math.floor((rec.duration_minutes || 0) / 60);
        const minutes = (rec.duration_minutes || 0) % 60;
        const categoryLabel = rec.service_categories?.name || 'Outros';

        return {
          id: rec.id,
          service_name: rec.name,
          description_service: rec.description || '',
          time_hours: hours,
          time_minuts: minutes,
          service_value: rec.price,
          color: rec.color || '#189143',
          category: {
            id: rec.category_id || 'outros',
            label: categoryLabel,
          },
          coverImage: rec.cover_image_url || undefined,
          createdAt: rec.created_at,
        };
      });

      setServices(mappedServices);
    } catch (error) {
      const mapped = mapSupabaseAuthError(error);
      toast.error(mapped.description, { title: 'Erro ao carregar serviços' });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [setServices]);

  const loadCompany = useCallback(async () => {
    try {
      const company = await companyService.getCompanyByOwner();
      if (company?.slug) {
        setCompanySlug(company.slug);
      }
    } catch (error) {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadServices();
    loadCompany();
  }, [loadServices, loadCompany]);

  const initialServices = useMemo<ServiceItem[]>(() => {
    return storeServices.map((service) => {
      const categoryName =
        typeof service.category === 'object' && service.category !== null
          ? service.category.label
          : String(service.category || 'Outros');

      const categoryId = typeof service.category === 'object' && service.category !== null 
          ? String(service.category.id)
          : undefined;

      return {
        id: service.id,
        service_name: service.service_name,
        description_service: service.description_service,
        time_hours: service.time_hours,
        time_minuts: service.time_minuts,
        service_value: service.service_value,
        color: service.color,
        category: categoryName,
        categoryId,
        coverImage: service.coverImage,
      };
    });
  }, [storeServices]);

  const filteredServices = useMemo<ServiceItem[]>(() => {
    if (customFiltered !== null) return customFiltered;
    if (!searchTerm.trim()) return initialServices;
    const term = searchTerm.toLowerCase().trim();
    return initialServices.filter(
      (item) =>
        item.service_name.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term)
    );
  }, [initialServices, searchTerm, customFiltered]);

  const setFilteredServices = useCallback((filtered: ServiceItem[]) => {
    setCustomFiltered(filtered);
  }, []);

  const handleShareCompanyLink = useCallback(() => {
    const slug = companySlug || 'agendamento';
    const link = `https://connectservice.com.br/${slug}`;
    Clipboard.setString(link);
    toast.success('Link da página de agendamento copiado! (Disponível em breve)');
  }, [companySlug]);

  const handleShareServiceLink = useCallback((serviceId: string) => {
    const slug = companySlug || 'agendamento';
    const link = `https://connectservice.com.br/${slug}?service=${serviceId}`;
    Clipboard.setString(link);
    toast.success('Link do serviço copiado! (Disponível em breve)');
  }, [companySlug]);

  const handleRenameCategory = useCallback(async (categoryId: string, newName: string) => {
    try {
      await serviceCatalogService.updateCategory(categoryId, newName);
      // update local state mapping
      useServiceStore.getState().updateCategoryLabel(categoryId, newName);
      toast.success('Categoria renomeada com sucesso!');
    } catch (error) {
      toast.error('Erro ao renomear categoria');
    }
  }, []);

  const handleDeleteCategory = useCallback(async (categoryId: string) => {
    try {
      await serviceCatalogService.deleteCategory(categoryId);
      // update local state
      useServiceStore.getState().reassignCategoryToOthers(categoryId);
      toast.success('Categoria excluída com sucesso!');
    } catch (error) {
      toast.error('Erro ao excluir categoria');
    }
  }, []);

  return {
    initialServices,
    filteredServices,
    setFilteredServices,
    searchTerm,
    setSearchTerm,
    isLoading,
    isRefreshing,
    loadServices,
    handleShareCompanyLink,
    handleShareServiceLink,
    handleRenameCategory,
    handleDeleteCategory,
  };
}