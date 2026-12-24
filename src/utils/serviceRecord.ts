import { Service } from '~/models/service.model';
import type { serviceCatalogService } from '~/services/serviceCatalogService';

type ServiceRecord = Awaited<ReturnType<typeof serviceCatalogService.fetchServices>>[number];

/** Converte o registro do Supabase para o formato usado nas telas. */
export function mapServiceRecord(record: ServiceRecord): Service {
  const duration = record.duration_minutes || 0;
  return {
    id: record.id,
    service_name: record.name,
    description_service: record.description || '',
    time_hours: Math.floor(duration / 60),
    time_minuts: duration % 60,
    service_value: record.price,
    color: record.color || '#189143',
    category: {
      id: record.category_id || 'outros',
      label: record.service_categories?.name || 'Outros',
    },
    coverImage: record.cover_image_url || undefined,
    createdAt: record.created_at,
  };
}
