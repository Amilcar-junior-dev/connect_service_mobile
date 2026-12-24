import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { router } from 'expo-router';

import { Employee } from '~/models/employee.model';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useModalStore } from '~/store/useModalStore';

export type SectionKey = 'dados' | 'horarios' | 'folgas' | 'link' | 'funcionarios' | 'sair';

export function useMoreScreenViewModel() {
  const [openSection, setOpenSection] = useState<SectionKey | null>(null);

  const email = useAuthStore((state) => state.user?.email);
  const company = useCompanyStore((state) => state.company);
  const hasLoadError = useCompanyStore((state) => state.hasLoadError);
  const fetchCompany = useCompanyStore((state) => state.fetchCompany);

  const employees = useEmployeeStore((state) => state.employees);
  const [filteredEmployees, setFilteredEmployees] = useState<Employee[]>(employees);
  const openModal = useModalStore((state) => state.openModal);

  // Busca ao abrir a tela e quando outra conta entra
  useEffect(() => {
    fetchCompany();
  }, [email, fetchCompany]);

  const handleLogout = useCallback(() => {
    Alert.alert(
      'Sair da conta',
      'Serviços e clientes continuam salvos na sua conta. Já os agendamentos e a equipe ainda ficam só neste aparelho e serão apagados. Deseja sair?',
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
    employees,
    filteredEmployees,
    setFilteredEmployees,
    openEmployeeModal: () => openModal('EMPLOYEE'),
  };
}
