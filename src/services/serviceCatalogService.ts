import { supabase } from '~/lib/supabase';

export interface ServiceCategory {
  id: string;
  company_id: string;
  name: string;
  created_at: string;
}

export interface CreateServicePayload {
  name: string;
  description?: string;
  price: number;
  duration_minutes: number;
  color?: string;
  category_id?: string;
  cover_image_url?: string;
}

export interface ServiceRecord {
  id: string;
  company_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  color: string | null;
  cover_image_url: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
  service_categories?: {
    name: string;
  } | null;
}

export const serviceCatalogService = {
  /**
   * Busca todas as categorias de serviço pertencentes à empresa do usuário logado.
   */
  async fetchCategories(): Promise<ServiceCategory[]> {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) throw new Error('Usuário não autenticado');

    // Busca empresa do usuário
    const { data: company } = await supabase
      .from('companies')
      .select('id')
      .eq('owner_id', userData.user.id)
      .maybeSingle();

    if (!company?.id) return [];

    const { data, error } = await supabase
      .from('service_categories')
      .select('*')
      .eq('company_id', company.id)
      .order('name', { ascending: true });

    if (error) throw error;
    return data || [];
  },

  /**
   * Cria uma nova categoria de serviço vinculada à empresa do usuário logado.
   */
  async createCategory(name: string): Promise<ServiceCategory> {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) throw new Error('Usuário não autenticado');

    const { data: company } = await supabase
      .from('companies')
      .select('id')
      .eq('owner_id', userData.user.id)
      .maybeSingle();

    if (!company?.id) throw new Error('Empresa não encontrada');

    const { data, error } = await supabase
      .from('service_categories')
      .insert({
        company_id: company.id,
        name: name.trim(),
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Busca todos os serviços da empresa logada.
   */
  async fetchServices(): Promise<ServiceRecord[]> {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) throw new Error('Usuário não autenticado');

    const { data: company } = await supabase
      .from('companies')
      .select('id')
      .eq('owner_id', userData.user.id)
      .maybeSingle();

    if (!company?.id) return [];

    const { data, error } = await supabase
      .from('services')
      .select(`
        *,
        service_categories (
          name
        )
      `)
      .eq('company_id', company.id)
      .eq('active', true)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data as unknown as ServiceRecord[]) || [];
  },

  /**
   * Cadastra um novo serviço na empresa do usuário logado.
   */
  async createService(payload: CreateServicePayload): Promise<ServiceRecord> {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) throw new Error('Usuário não autenticado');

    const { data: company } = await supabase
      .from('companies')
      .select('id')
      .eq('owner_id', userData.user.id)
      .maybeSingle();

    if (!company?.id) throw new Error('Empresa não encontrada');

    const { data, error } = await supabase
      .from('services')
      .insert({
        company_id: company.id,
        category_id: payload.category_id || null,
        name: payload.name.trim(),
        description: payload.description || null,
        price: payload.price,
        duration_minutes: payload.duration_minutes,
        color: payload.color || '#189143',
        cover_image_url: payload.cover_image_url || null,
        active: true,
      })
      .select(`
        *,
        service_categories (
          name
        )
      `)
      .single();

    if (error) throw error;
    return data as unknown as ServiceRecord;
  },

  /**
   * Upload de Imagem de Capa no Supabase Storage
   */
  async uploadServiceImage(localUri: string): Promise<string> {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) throw new Error('Usuário não autenticado');

    const { data: company } = await supabase
      .from('companies')
      .select('id')
      .eq('owner_id', userData.user.id)
      .maybeSingle();

    if (!company?.id) throw new Error('Empresa não encontrada');

    const response = await fetch(localUri);
    const blob = await response.blob();

    const extMatch = localUri.match(/\.([^.]+)$/);
    const ext = extMatch ? extMatch[1] : 'jpg';

    const filePath = `${company.id}/services/${Date.now()}_${Math.random().toString(36).substring(7)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('company-assets')
      .upload(filePath, blob, {
        contentType: ext === 'png' ? 'image/png' : 'image/jpeg',
        upsert: true,
      });

    if (uploadError) throw uploadError;

    const { data: publicUrlData } = supabase.storage
      .from('company-assets')
      .getPublicUrl(filePath);

    return publicUrlData.publicUrl;
  },

  /**
   * Remove (ou inativa) um serviço existente.
   */
  async deleteService(id: string): Promise<void> {
    const { error } = await supabase
      .from('services')
      .update({ active: false })
      .eq('id', id);

    if (error) throw error;
  },
};
