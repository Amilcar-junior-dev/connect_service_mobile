import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { router } from 'expo-router';

import { useFutureAppointments } from '~/components/futureAppointments/useFutureAppointments';
import { useUnsavedGuard } from '~/hooks/useUnsavedGuard';
import { APPOINTMENT_ERROR, hasErrorCode } from '~/services/appointmentService';
import { employeeService } from '~/services/employeeService';
import { getAccountVersion } from '~/store/accountVersion';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { toast } from '~/store/useToastStore';

import { useEmployeeSave } from './useEmployeeSave';

export type EmployeeSection = 'dados' | 'servicos' | 'horario' | 'folgas' | 'situacao';

const LAST_ACTIVE = 'P0001';

export function useEmployeeScreenViewModel(employeeId: string) {
  const employees = useEmployeeStore((state) => state.employees);
  const isLoading = useEmployeeStore((state) => state.isLoading);
  const isFresh = useEmployeeStore((state) => state.isFresh);
  const hasLoadError = useEmployeeStore((state) => state.hasLoadError);
  const fetchEmployees = useEmployeeStore((state) => state.fetchEmployees);
  const company = useCompanyStore((state) => state.company);
  const isCompanyFresh = useCompanyStore((state) => state.isFresh);
  const hasCompanyError = useCompanyStore((state) => state.hasLoadError);
  const fetchCompany = useCompanyStore((state) => state.fetchCompany);
  const [openSection, setOpenSection] = useState<EmployeeSection | null>('dados');
  const [dirtySections, setDirtySections] = useState<EmployeeSection[]>([]);
  const { save, isSaving, canSave } = useEmployeeSave(employeeId);
  const futureAppointments = useFutureAppointments({ employeeId });
  useUnsavedGuard(dirtySections.length > 0);

  const employee = employees.find(({ id }) => id === employeeId);

  const load = useCallback(() => {
    fetchEmployees();
    if (!useCompanyStore.getState().isFresh) fetchCompany();
  }, [fetchEmployees, fetchCompany]);

  useEffect(load, [load]);

  const onDirtyChange = useMemo(() => {
    const mark = (section: EmployeeSection) => (isDirty: boolean) =>
      setDirtySections((current) => {
        const others = current.filter((key) => key !== section);
        return isDirty ? [...others, section] : others;
      });
    return { dados: mark('dados'), servicos: mark('servicos'), horario: mark('horario'), folgas: mark('folgas') };
  }, []);

  const hasError = hasLoadError || hasCompanyError;
  const isPending = isLoading || !isFresh || !company;
  const status = employee && company ? 'ready' : isPending && !hasError ? 'loading' : 'empty';

  const changeActive = (active: boolean) =>
    save({
      request: async () => {
        await employeeService.setActive(employeeId, active);
        return { active };
      },
      success: active ? 'Profissional reativado!' : 'Profissional desativado!',
      onError: (error) => {
        if (hasErrorCode(error, APPOINTMENT_ERROR.hasFuture)) {
          toast.error('Há agendamentos futuros com este profissional. Resolva cada um antes de desativar.');
          futureAppointments.show();
          return true;
        }
        if (!hasErrorCode(error, LAST_ACTIVE)) return false;
        toast.error('A empresa precisa de pelo menos um profissional ativo.');
        fetchEmployees();
        return true;
      },
    });

  const confirmDeactivate = () => {
    const account = getAccountVersion();
    Alert.alert(
      `Desativar ${employee?.name}?`,
      'Some das escolhas, mas o histórico continua. Você pode reativar quando quiser.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desativar',
          style: 'destructive',
          onPress: () => (account === getAccountVersion() ? changeActive(false) : undefined),
        },
      ]
    );
  };

  return {
    employee,
    company,
    status,
    hasLoadError: hasError,
    hasStaleData: Boolean(employee && company) && !(isFresh && isCompanyFresh),
    load,
    openSection,
    toggleSection: (key: EmployeeSection) => setOpenSection((current) => (current === key ? null : key)),
    onDirtyChange,
    isOnlyActive: Boolean(employee?.active) && employees.filter(({ active }) => active).length === 1,
    confirmDeactivate,
    futureAppointments,
    reactivate: () => changeActive(true),
    isSaving,
    canSave,
    goBack: () => router.back(),
  };
}
