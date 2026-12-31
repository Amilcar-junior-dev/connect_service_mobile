import { supabase } from '~/lib/supabase';
import type { BookingRules, Company, CompanyProfile, PageSettings, PageStatus, WeekHours } from '~/models/company.model';
import { getAccountVersion } from '~/store/accountVersion';
import { decodeBase64ToArrayBuffer } from '~/utils/base64';
import { slugCandidates } from '~/utils/slug';

import { getCompanyId } from './currentCompany';

export interface CreateCompanyPayload {
  firstName: string;
  lastName?: string;
  specialization: string;
  companyName: string;
  zipCode?: string;
  city?: string;
  state?: string;
  address?: string;
  operatingHours?: WeekHours;
}

export type ImageKind = 'logo' | 'cover' | 'avatar' | 'employee';
const IMAGE_FOLDERS: Record<ImageKind, string> = {
  logo: 'branding',
  cover: 'branding',
  avatar: 'profile',
  employee: 'employees',
};

/** Nenhum endereço de página livre para o nome escolhido. */
export class SlugUnavailableError extends Error {}

const UNIQUE_VIOLATION = '23505';

const assertSameAccount = (account: number): void => {
  if (account !== getAccountVersion()) throw new Error('A conta mudou durante a operação');
};

/** Grava só as colunas recebidas e devolve a empresa atualizada. */
async function updateCompany(changes: Partial<CompanyProfile & BookingRules & PageSettings & PageStatus> & { operating_hours?: WeekHours }): Promise<Company> {
  const id = await getCompanyId();
  const { data, error } = await supabase.from('companies').update(changes).eq('id', id).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Nenhuma empresa foi alterada');
  return data;
}

export const companyService = {
  updateProfile: (profile: Partial<CompanyProfile>): Promise<Company> => updateCompany(profile),

  updateHours: (hours: WeekHours): Promise<Company> => updateCompany({ operating_hours: hours }),

  updateBookingRules: (rules: Partial<BookingRules & PageSettings & PageStatus>): Promise<Company> => updateCompany(rules),

  /** Envia uma imagem da empresa ou da equipe e devolve a URL pública. Não grava em nenhuma tabela. */
  async uploadImage({ kind, base64 }: { kind: ImageKind; base64: string }): Promise<string> {
    const id = await getCompanyId();
    const bucket = supabase.storage.from('company-assets');
    const { data, error } = await bucket.upload(`${id}/${IMAGE_FOLDERS[kind]}/${kind}-${Date.now()}.jpg`, decodeBase64ToArrayBuffer(base64), {
      contentType: 'image/jpeg',
      upsert: false,
    });
    if (error) throw error;
    return bucket.getPublicUrl(data.path).data.publicUrl;
  },

  /**
   * Salva os dados da empresa e do perfil do dono no Supabase.
   * Se o endereço da página estiver ocupado, tenta o próximo sufixo.
   */
  async createCompany(payload: CreateCompanyPayload) {
    const account = getAccountVersion();
    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError || !userData?.user) {
      throw new Error('Usuário não autenticado');
    }

    for (const slug of slugCandidates(payload.companyName)) {
      assertSameAccount(account);
      const { data, error } = await supabase
        .from('companies')
        .upsert(
          {
            owner_id: userData.user.id,
            first_name: payload.firstName,
            last_name: payload.lastName,
            specialization: payload.specialization,
            company_name: payload.companyName,
            slug,
            segment: payload.specialization,
            team_size: 'solo',
            service_type: 'fixed',
            zip_code: payload.zipCode,
            city: payload.city,
            state: payload.state,
            address: payload.address,
            operating_hours: payload.operatingHours,
            onboarding_completed: true,
          },
          { onConflict: 'owner_id' }
        )
        .select()
        .single();

      if (error?.code === UNIQUE_VIOLATION) continue;
      if (error) throw error;

      assertSameAccount(account);
      const fullName = [payload.firstName, payload.lastName].filter(Boolean).join(' ');
      await supabase.auth.updateUser({ data: { full_name: fullName } });
      assertSameAccount(account);
      return data;
    }

    throw new SlugUnavailableError('Nenhum endereço de página disponível');
  },

  /** Envia a foto do dono e grava a URL pública na empresa e no perfil. */
  async uploadProfilePhoto({ companyId, base64 }: { companyId: string; base64: string }): Promise<string> {
    const account = getAccountVersion();
    const bucket = supabase.storage.from('company-assets');
    const { data, error } = await bucket.upload(
      `${companyId}/profile/${Date.now()}.jpg`,
      decodeBase64ToArrayBuffer(base64),
      { contentType: 'image/jpeg', upsert: false }
    );
    if (error) throw error;
    assertSameAccount(account);

    const url = bucket.getPublicUrl(data.path).data.publicUrl;
    const { error: updateError } = await supabase.from('companies').update({ avatar_url: url }).eq('id', companyId);
    if (updateError) throw updateError;
    assertSameAccount(account);

    await supabase.auth.updateUser({ data: { avatar_url: url } });
    assertSameAccount(account);
    return url;
  },

  /**
   * Busca as configurações da empresa do usuário atual.
   * Lança erro se a consulta falhar; nulo significa que a empresa ainda não existe.
   */
  async getCompanyByOwner() {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw userError;
    if (!userData?.user) return null;

    const { data, error } = await supabase
      .from('companies')
      .select('*')
      .eq('owner_id', userData.user.id)
      .maybeSingle();

    if (error) throw error;
    return data;
  },
};
