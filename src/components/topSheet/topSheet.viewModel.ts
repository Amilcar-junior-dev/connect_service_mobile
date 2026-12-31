import { useEffect, useState } from 'react';

import { router } from 'expo-router';

import { accountService } from '~/services/accountService';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useAuthStore } from '~/store/useAuthStore';
import { countNew, useBookingInboxStore } from '~/store/useBookingInboxStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { remoteImage } from '~/utils/remoteImage';

const MAX_SHOWN = 9;
const NO_PROFILE = { name: '', avatarUrl: '' };

/** Topo da Home: quem está na conta, o olho que esconde os valores e o sino dos avisos da página. */
export function useTopSheetViewModel() {
  const email = useAuthStore((state) => state.user?.email);
  const company = useCompanyStore((state) => state.company);
  const storeAvatar = useOnboardingStore((state) => state.avatarUrl);
  const storeName = useOnboardingStore((state) => state.firstName);
  const storeWorkplace = useOnboardingStore((state) => state.workplaceName);
  const newCount = useBookingInboxStore(countNew);
  const isValueHidden = useAgendaStore((state) => state.isValueHidden);
  const toggleValue = useAgendaStore((state) => state.toggleValue);
  const [profile, setProfile] = useState(NO_PROFILE);

  useEffect(() => {
    let isCurrent = true;
    setProfile(NO_PROFILE);
    accountService
      .fetchProfile()
      .then((found) => {
        if (isCurrent) setProfile(found);
      })
      // Sem o perfil, o topo mostra o nome padrão
      .catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, [email]);

  return {
    // Com a empresa carregada, ela manda: uma foto removida não pode voltar pelo perfil antigo
    avatarUri: company ? remoteImage(company.avatar_url) : remoteImage(storeAvatar) || remoteImage(profile.avatarUrl),
    displayName: company?.company_name || storeWorkplace || storeName || profile.name || 'Connect Service',
    isValueHidden,
    toggleValue,
    newText: newCount === 0 ? null : newCount > MAX_SHOWN ? `${MAX_SHOWN}+` : String(newCount),
    inboxLabel: newCount === 0 ? 'Avisos da página' : `Avisos da página, ${newCount} ${newCount === 1 ? 'novo' : 'novos'}`,
    openInbox: () => router.navigate('/booking-inbox'),
  };
}
