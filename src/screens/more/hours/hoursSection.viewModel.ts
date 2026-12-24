import { useMemo } from 'react';

import { Company, WeekHours } from '~/models/company.model';
import { companyService } from '~/services/companyService';
import { getAccountVersion } from '~/store/accountVersion';
import { toast } from '~/store/useToastStore';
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

  const onSave = async () => {
    if (editor.hasErrors) {
      toast.error('Corrija os dias com erro para salvar.');
      return;
    }
    await save({
      changes: async () => (editor.isDirty ? { operating_hours: await mergeWithSavedWeek(editor.changedDays) } : {}),
      request: ({ operating_hours }) => companyService.updateHours(operating_hours ?? editor.week),
      success: 'Horários salvos!',
      onSaved: editor.reset,
    });
  };

  return { editor, onSave, isSaving, canSave, isDirty: editor.isDirty };
}
