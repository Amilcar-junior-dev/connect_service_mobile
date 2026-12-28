import { useMemo, useRef } from 'react';

import { useFutureAppointments } from '~/components/futureAppointments/useFutureAppointments';
import { Company, WeekHours } from '~/models/company.model';
import { companyService } from '~/services/companyService';
import { getAccountVersion } from '~/store/accountVersion';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { toast } from '~/store/useToastStore';
import { leftHours } from '~/utils/affected';
import { getHoursOfDate } from '~/utils/availability';
import { readWeekHours } from '~/utils/workingHours';

import { useSectionSave } from '../useSectionSave';
import { useWeekDraft } from './useWeekDraft';

/** Troca só os dias alterados na semana que está no banco, que pode ter mudado em outro aparelho. */
async function mergeWithSavedWeek(days: WeekHours): Promise<WeekHours> {
  const account = getAccountVersion();
  const current = await companyService.getCompanyByOwner();
  if (!current || account !== getAccountVersion()) throw new Error('Empresa indisponível');
  return { ...readWeekHours(current.operating_hours), ...days };
}

export function useHoursSectionViewModel(company: Company) {
  const { save, isSaving, canSave } = useSectionSave();
  const saved = useMemo(() => readWeekHours(company.operating_hours), [company.operating_hours]);
  const editor = useWeekDraft(saved);

  const affected = useFutureAppointments({});
  // Horário de antes da primeira mudança. Quem ainda está na lista não pode sumir ao salvar outro dia
  const baseHours = useRef<unknown>(null);

  /** Quem ficou fora do horário novo, contando o horário próprio de cada profissional. */
  const showAffected = (before: unknown, after: unknown) =>
    affected.show(async (appointments) => {
      if (!useEmployeeStore.getState().isFresh) await useEmployeeStore.getState().fetchEmployees();
      const { employees, isFresh } = useEmployeeStore.getState();
      if (!isFresh) throw new Error('Equipe indisponível');
      return appointments.filter((item) => {
        const own = employees.find(({ id }) => id === item.employee_id)?.working_hours ?? null;
        const hoursIn = (week: unknown) => getHoursOfDate(item.appointment_date, week, own);
        return leftHours(item, hoursIn(before), hoursIn(after));
      });
    });

  const onSave = async () => {
    if (editor.hasErrors) {
      toast.error('Corrija os dias com erro para salvar.');
      return;
    }
    await save({
      changes: async () => (editor.isDirty ? { operating_hours: await mergeWithSavedWeek(editor.changedDays) } : {}),
      request: ({ operating_hours }) => companyService.updateHours(operating_hours ?? editor.week),
      success: 'Horários salvos!',
      onSaved: ({ operating_hours }) => {
        editor.reset();
        if (affected.isClear) baseHours.current = company.operating_hours;
        showAffected(baseHours.current, operating_hours);
      },
    });
  };

  return { affected, editor, onSave, isSaving, canSave, isDirty: editor.isDirty };
}
