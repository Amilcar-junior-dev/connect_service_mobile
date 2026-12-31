import { router } from 'expo-router';

import type { Company } from '~/models/company.model';
import { accountDeletionService } from '~/services/accountDeletionService';
import { companyService } from '~/services/companyService';

import { getAccountVersion } from './accountVersion';
import { useAuthStore } from './useAuthStore';
import { useCompanyStore } from './useCompanyStore';
import { useOnboardingStore } from './useOnboardingStore';

export type AccountStatus =
  | { destination: 'deletion'; purgeAt: string }
  | { destination: 'onboarding' }
  | { destination: 'home'; company: Company };

interface AccountData {
  company: Company | null;
  purgeAt: string | null;
}

/** A única regra de destino: login, reabertura do app e fim da configuração passam por aqui. */
export function decideDestination({ company, purgeAt }: AccountData): AccountStatus {
  if (purgeAt) return { destination: 'deletion', purgeAt };
  if (!company?.onboarding_completed) return { destination: 'onboarding' };
  return { destination: 'home', company };
}

/** Consulta a conta. Lança erro sem resposta; nulo significa que a conta mudou durante a consulta. */
export async function checkAccount(): Promise<AccountStatus | null> {
  const account = getAccountVersion();
  const [company, purgeAt] = await Promise.all([companyService.getCompanyByOwner(), accountDeletionService.getPurgeDate()]);
  return account === getAccountVersion() ? decideDestination({ company, purgeAt }) : null;
}

/** Empresa pronta salva no aparelho, para abrir sem internet. */
export const hasSavedCompany = (): boolean => {
  const { company } = useCompanyStore.getState();
  // Registros de versões anteriores não têm o campo; só empresa pronta era salva
  return company !== null && company.onboarding_completed !== false;
};

/** Antes de trocar de fluxo: quem entra não pode voltar ao login nem ao cadastro. */
export function closeStackedScreens(): void {
  if (router.canDismiss()) router.dismissAll();
}

export function openAccount(status: AccountStatus): void {
  if (status.destination === 'deletion') {
    // Sem isso, reabrir sem internet mostraria a Home com os dados salvos
    useCompanyStore.getState().clearCompany();
    useAuthStore.getState().setPurgeAt(status.purgeAt);
    router.replace('/account-deletion');
    return;
  }
  if (status.destination === 'onboarding') {
    router.replace('/onboarding');
    return;
  }
  const { company } = status;
  useCompanyStore.getState().setCompany(company);
  useOnboardingStore.getState().setCompanyProfile({
    firstName: company.first_name,
    lastName: company.last_name,
    workplaceName: company.company_name,
    avatarUrl: company.avatar_url,
  });
  router.replace('/(private)/(tabs)/home');
}
