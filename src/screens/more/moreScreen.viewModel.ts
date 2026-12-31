import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { router } from 'expo-router';

import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';

export type SectionKey = 'dados' | 'horarios' | 'folgas' | 'link' | 'equipe' | 'avisos' | 'sair';

export interface MoreScreenProps {
  /** Seção pedida pelo atalho de outra tela. */
  section?: SectionKey;
  /** Muda a cada toque no atalho: a aba continua montada. */
  request?: string;
}

export function useMoreScreenViewModel({ section, request }: MoreScreenProps = {}) {
  const [openSection, setOpenSection] = useState<SectionKey | null>(null);

  useEffect(() => {
    if (section) setOpenSection(section);
  }, [section, request]);

  const email = useAuthStore((state) => state.user?.email);
  const company = useCompanyStore((state) => state.company);
  const hasLoadError = useCompanyStore((state) => state.hasLoadError);
  const fetchCompany = useCompanyStore((state) => state.fetchCompany);

  // Busca ao abrir a tela e quando outra conta entra
  useEffect(() => {
    fetchCompany();
  }, [email, fetchCompany]);

  const handleLogout = useCallback(() => {
    Alert.alert(
      'Sair da conta',
      'Agendamentos, equipe, serviços e clientes continuam salvos na sua conta. Deseja sair?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sair',
          style: 'destructive',
          onPress: () => {
            useAuthStore.getState().logout();
            router.replace('/login');
          },
        },
      ],
      { cancelable: true }
    );
  }, []);

  return {
    openSection,
    showSection: setOpenSection,
    toggleSection: (key: SectionKey) => setOpenSection((current) => (current === key ? null : key)),
    company,
    hasLoadError,
    fetchCompany,
    handleLogout,
    openDeleteAccount: () => router.push('/delete-account'),
  };
}
