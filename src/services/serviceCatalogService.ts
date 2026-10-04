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
  cover_image_url?: string | null;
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
  async uploadServiceImage(localUri: string, base64Data?: string): Promise<string> {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) throw new Error('Usuário não autenticado');

    const { data: company } = await supabase
      .from('companies')
      .select('id')
      .eq('owner_id', userData.user.id)
      .maybeSingle();

    if (!company?.id) throw new Error('Empresa não encontrada');

    let fileBody: Blob | ArrayBuffer;
    
    if (base64Data) {
      const { decodeBase64ToArrayBuffer } = await import('~/utils/base64');
      fileBody = decodeBase64ToArrayBuffer(base64Data);
    } else if (localUri.startsWith('data:image')) {
      const { decodeBase64ToArrayBuffer } = await import('~/utils/base64');
      const b64 = localUri.split(',')[1];
      fileBody = decodeBase64ToArrayBuffer(b64);
    } else {
      const response = await fetch(localUri);
      fileBody = await response.blob();
    }

    const extMatch = localUri.match(/\.([^.]+)$/);
    const ext = extMatch ? extMatch[1] : 'jpg';

    const filePath = `${company.id}/services/${Date.now()}_${Math.random().toString(36).substring(7)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('company-assets')
      .upload(filePath, fileBody, {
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

  /**
   * Atualiza os dados de um serviço existente.
   */
  async updateService(id: string, payload: Partial<CreateServicePayload>): Promise<ServiceRecord> {
    const updateData: any = { updated_at: new Date().toISOString() };

    if (payload.name !== undefined) updateData.name = payload.name.trim();
    if (payload.description !== undefined) updateData.description = payload.description || null;
    if (payload.price !== undefined) updateData.price = payload.price;
    if (payload.duration_minutes !== undefined) updateData.duration_minutes = payload.duration_minutes;
    if (payload.color !== undefined) updateData.color = payload.color;
    if (payload.category_id !== undefined) updateData.category_id = payload.category_id || null;
    if (payload.cover_image_url !== undefined) updateData.cover_image_url = payload.cover_image_url || null;

    const { data, error } = await supabase
      .from('services')
      .update(updateData)
      .eq('id', id)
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
   * Atualiza o nome de uma categoria.
   */
  async updateCategory(id: string, name: string): Promise<ServiceCategory> {
    const { data, error } = await supabase
      .from('service_categories')
      .update({ name: name.trim() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data as ServiceCategory;
  },

  /**
   * Exclui uma categoria, reatribuindo seus serviços para "Outros" (category_id = null).
   */
  async deleteCategory(id: string): Promise<void> {
    // 1. Reatribuir serviços da categoria para null (Outros)
    const { error: updateError } = await supabase
      .from('services')
      .update({ category_id: null })
      .eq('category_id', id);

    if (updateError) throw updateError;

    // 2. Excluir a categoria
    const { error: deleteError } = await supabase
      .from('service_categories')
      .delete()
      .eq('id', id);

    if (deleteError) throw deleteError;
  },
};
