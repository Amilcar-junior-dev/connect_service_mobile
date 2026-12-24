import { supabase } from '~/lib/supabase';
import { Client } from '~/models/client.model';
import { decodeBase64ToArrayBuffer } from '~/utils/base64';
import { normalizePhone } from '~/utils/phone';

import { getCompanyId } from './currentCompany';

export interface CreateClientPayload {
  name: string;
  /** Só dígitos. Veja normalizePhone. */
  phone: string;
  email?: string | null;
  birth_date?: string | null;
  notes?: string | null;
  avatar_url?: string | null;
}

export const clientService = {
  async fetchClients(): Promise<Client[]> {
    const companyId = await getCompanyId();

    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .eq('company_id', companyId)
      .eq('active', true)
      .order('name', { ascending: true });

    if (error) throw error;
    return data as Client[];
  },

  async createClient(payload: CreateClientPayload): Promise<Client> {
    const companyId = await getCompanyId();

    const { data, error } = await supabase
      .from('clients')
      .insert({
        company_id: companyId,
        name: payload.name,
        phone: payload.phone,
        email: payload.email,
        birth_date: payload.birth_date,
        notes: payload.notes,
        avatar_url: payload.avatar_url,
        active: true,
      })
      .select()
      .single();

    if (error) throw error;
    return data as Client;
  },

  async updateClient(
    id: string,
    payload: Partial<CreateClientPayload> & { active?: boolean }
  ): Promise<Client> {
    const companyId = await getCompanyId();

    const { data, error } = await supabase
      .from('clients')
      .update({
        ...payload,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('company_id', companyId)
      .select()
      .single();

    if (error) throw error;
    return data as Client;
  },

  async deleteClient(id: string): Promise<void> {
    const companyId = await getCompanyId();

    const { data, error } = await supabase
      .from('clients')
      .update({
        active: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('company_id', companyId)
      .select('id');

    if (error) throw error;
    if (!data?.length) throw new Error('Cliente não encontrado');
  },

  async checkPhoneExists(phone: string, excludeId?: string): Promise<boolean> {
    const companyId = await getCompanyId();

    let query = supabase
      .from('clients')
      .select('id')
      .eq('company_id', companyId)
      .eq('active', true)
      .eq('phone', normalizePhone(phone));

    if (excludeId) {
      query = query.neq('id', excludeId);
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data?.length ?? 0) > 0;
  },

  async uploadClientAvatar(base64: string): Promise<string> {
    const companyId = await getCompanyId();

    const arrayBuffer = decodeBase64ToArrayBuffer(base64);
    const fileName = `${companyId}/clients/${Date.now()}_${Math.floor(Math.random() * 1000)}.jpg`;

    const { data, error } = await supabase.storage
      .from('company-assets')
      .upload(fileName, arrayBuffer, {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (error) throw error;

    const { data: publicUrlData } = supabase.storage
      .from('company-assets')
      .getPublicUrl(data.path);

    return publicUrlData.publicUrl;
  },
};
