import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { router } from 'expo-router';

import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';

export type SectionKey = 'dados' | 'horarios' | 'folgas' | 'link' | 'equipe' | 'sair';

export function useMoreScreenViewModel() {
  const [openSection, setOpenSection] = useState<SectionKey | null>(null);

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
      'Equipe, serviços e clientes continuam salvos na sua conta. Já os agendamentos ainda ficam só neste aparelho e serão apagados. Deseja sair?',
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
    toggleSection: (key: SectionKey) => setOpenSection((current) => (current === key ? null : key)),
    company,
    hasLoadError,
    fetchCompany,
    handleLogout,
  };
}
