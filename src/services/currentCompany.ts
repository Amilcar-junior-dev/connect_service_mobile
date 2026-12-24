import { supabase } from '~/lib/supabase';
import { getAccountVersion } from '~/store/accountVersion';

/** Id da empresa de quem está na conta. Lança erro se a conta mudar durante a consulta. */
export const getCompanyId = async (): Promise<string> => {
  const account = getAccountVersion();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user) throw new Error('Usuário não autenticado');

  const { data: companyData, error: companyError } = await supabase
    .from('companies')
    .select('id')
    .eq('owner_id', authData.user.id)
    .single();

  if (companyError || !companyData) throw new Error('Empresa não encontrada');
  // Evita gravar na empresa de quem entrou enquanto a operação de outra conta rodava
  if (account !== getAccountVersion()) throw new Error('A conta mudou durante a operação');
  return companyData.id;
};
