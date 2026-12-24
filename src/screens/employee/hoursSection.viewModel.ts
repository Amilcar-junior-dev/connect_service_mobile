import { useCallback, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { Company, WeekHours } from '~/models/company.model';
import { Employee } from '~/models/employee.model';
import { useWeekDraft } from '~/screens/more/hours/useWeekDraft';
import { companyService } from '~/services/companyService';
import { employeeService } from '~/services/employeeService';
import { getAccountVersion } from '~/store/accountVersion';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { toast } from '~/store/useToastStore';
import { describeDay, getEffectiveWeek, validateEmployeeWeek } from '~/utils/employeeHours';
import { readWeekHours, WEEK_DAYS } from '~/utils/workingHours';

import { useEmployeeSave } from './useEmployeeSave';

class CompanyHoursChangedError extends Error {}

/** Aplica os dias alterados sobre o que está no banco agora e confere o limite da empresa de novo. */
async function mergeWithSavedWeek(employeeId: string, days: WeekHours): Promise<WeekHours> {
  const account = getAccountVersion();
  const [team, company] = await Promise.all([employeeService.fetchEmployees(), companyService.getCompanyByOwner()]);
  const current = team.find(({ id }) => id === employeeId);
  if (!current || !company || account !== getAccountVersion()) throw new Error('Dados indisponíveis');
  const week = { ...readWeekHours(current.working_hours ?? company.operating_hours), ...days };
  if (Object.keys(validateEmployeeWeek(week, readWeekHours(company.operating_hours))).length > 0) {
    // A tela passa a mostrar o erro no dia, com os horários que estão no banco
    useEmployeeStore.getState().patchEmployee(employeeId, { working_hours: current.working_hours });
    useCompanyStore.getState().setCompany(company);
    throw new CompanyHoursChangedError();
  }
  return week;
}

export function useEmployeeHoursViewModel(employee: Employee, company: Company) {
  const { save, isSaving, canSave } = useEmployeeSave(employee.id);
  const isCompanyFresh = useCompanyStore((state) => state.isFresh);
  const [isStartingOwn, setIsStartingOwn] = useState(false);

  const companyWeek = useMemo(() => readWeekHours(company.operating_hours), [company.operating_hours]);
  const ownWeek = useMemo(
    () => (employee.working_hours ? readWeekHours(employee.working_hours) : null),
    [employee.working_hours]
  );
  const validate = useCallback((week: WeekHours) => validateEmployeeWeek(week, companyWeek), [companyWeek]);
  const editor = useWeekDraft(ownWeek ?? companyWeek, validate);
  const hasOwn = ownWeek !== null || isStartingOwn;
  const isDirty = hasOwn && (editor.isDirty || ownWeek === null);

  const effective = getEffectiveWeek(ownWeek, companyWeek);
  const describeWeek = (keep: (dayKey: string) => boolean) =>
    WEEK_DAYS.filter(({ key }) => keep(key)).map(({ key, label }) => `${label}: ${describeDay(effective[key])}`);
  const savedErrors = ownWeek ? validateEmployeeWeek(ownWeek, companyWeek) : {};

  const discard = () => {
    editor.reset();
    setIsStartingOwn(false);
  };

  const onSave = async () => {
    if (editor.hasErrors) {
      toast.error('Corrija os dias com erro para salvar.');
      return;
    }
    await save({
      request: async () => {
        if (!isDirty) return null;
        const week = await mergeWithSavedWeek(employee.id, editor.changedDays);
        await employeeService.updateHours(employee.id, week);
        return { working_hours: week };
      },
      success: 'Horário salvo!',
      onSaved: discard,
      onError: (error) => {
        if (!(error instanceof CompanyHoursChangedError)) return false;
        toast.error('O horário mudou em outro aparelho e este não cabe mais no da empresa. Confira e salve de novo.');
        return true;
      },
    });
  };

  const onFollowCompany = () => {
    // Horário próprio que ainda não foi salvo: basta descartar
    if (!ownWeek) {
      discard();
      return;
    }
    const account = getAccountVersion();
    Alert.alert('Voltar a seguir a empresa?', `O horário próprio de ${employee.name} será apagado.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Seguir a empresa',
        style: 'destructive',
        onPress: () => {
          if (account !== getAccountVersion()) return undefined;
          return save({
            request: async () => {
              await employeeService.updateHours(employee.id, null);
              return { working_hours: null };
            },
            success: 'Agora segue o horário da empresa!',
            onSaved: discard,
          });
        },
      },
    ]);
  };

  return {
    editor,
    hasOwn,
    lockedDays: WEEK_DAYS.map(({ key }) => key).filter((key) => !companyWeek[key].active),
    companyDays: describeWeek(() => true),
    reducedDays: describeWeek((key) => key in savedErrors),
    // Com a empresa toda fechada, só daria para gravar uma semana vazia
    canStartOwn: canSave && isCompanyFresh && Object.values(companyWeek).some(({ active }) => active),
    startOwn: () => setIsStartingOwn(true),
    onFollowCompany,
    onSave,
    isSaving,
    canSave: canSave && isCompanyFresh,
    isDirty,
  };
}
