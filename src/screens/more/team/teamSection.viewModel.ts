import { useEffect, useMemo, useState } from 'react';

import { router } from 'expo-router';

import { Employee } from '~/models/employee.model';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useModalStore } from '~/store/useModalStore';
import { useServiceStore } from '~/store/useServiceStore';
import { remoteImage } from '~/utils/remoteImage';

function badgeOf(employee: Employee): string | undefined {
  if (!employee.active) return 'Desativado';
  if (!employee.all_services && employee.service_ids.length === 0) return 'Sem serviços';
  return employee.is_owner ? 'Você' : undefined;
}

export function useTeamSectionViewModel(isOpen: boolean) {
  const employees = useEmployeeStore((state) => state.employees);
  const isFresh = useEmployeeStore((state) => state.isFresh);
  const isLoading = useEmployeeStore((state) => state.isLoading);
  const hasLoadError = useEmployeeStore((state) => state.hasLoadError);
  const fetchEmployees = useEmployeeStore((state) => state.fetchEmployees);
  const openModal = useModalStore((state) => state.openModal);
  const ownerPhoto = useCompanyStore((state) => state.company?.avatar_url);
  const serviceCount = useServiceStore((state) => state.services.length);
  const [showInactive, setShowInactive] = useState(false);
  const [found, setFound] = useState<Employee[]>([]);

  // Busca a cada abertura e quando um serviço entra ou sai: isso também muda a equipe
  useEffect(() => {
    if (isOpen) fetchEmployees();
  }, [isOpen, serviceCount, fetchEmployees]);

  const visible = useMemo(() => employees.filter(({ active }) => active || showInactive), [employees, showInactive]);

  return {
    visible,
    cards: found.map((employee) => ({
      id: employee.id,
      name: employee.name,
      // O dono sem foto própria usa a de "Dados da empresa"
      imageUrl: remoteImage(employee.avatar_url) || (employee.is_owner ? remoteImage(ownerPhoto) : ''),
      badge: badgeOf(employee),
    })),
    setFound,
    hasInactive: employees.some(({ active }) => !active),
    showInactive,
    toggleInactive: () => setShowInactive((current) => !current),
    isLoading: isLoading && employees.length === 0,
    hasLoadError,
    hasCache: employees.length > 0,
    fetchEmployees,
    canAdd: isFresh,
    addEmployee: () => openModal('EMPLOYEE'),
    // navigate, e não push: dois toques rápidos não abrem duas telas
    openEmployee: (id: string) => router.navigate(`/employee/${id}`),
  };
}
