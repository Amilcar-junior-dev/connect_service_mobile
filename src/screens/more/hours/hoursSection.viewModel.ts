import { useMemo, useState } from 'react';

import { Company, DayHours, WeekHours } from '~/models/company.model';
import { companyService } from '~/services/companyService';
import { getAccountVersion } from '~/store/accountVersion';
import { toast } from '~/store/useToastStore';
import {
  copyToOtherDays,
  getTime,
  readWeekHours,
  setTime,
  Time,
  TimeField,
  toggleBreak,
  validateWeek,
  WEEK_DAYS,
} from '~/utils/workingHours';

import { useSectionSave } from '../useSectionSave';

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
  const [draft, setDraft] = useState<WeekHours>({});
  const [target, setTarget] = useState<{ dayKey: string; field: TimeField } | null>(null);
  const [lastDayKey, setLastDayKey] = useState('segunda');

  const week = useMemo(() => ({ ...saved, ...draft }), [saved, draft]);
  const changedDays = Object.fromEntries(
    Object.entries(draft).filter(([key, day]) => JSON.stringify(day) !== JSON.stringify(saved[key]))
  );
  const isDirty = Object.keys(changedDays).length > 0;
  // Um dia fechado não serve de modelo para copiar
  const copyFrom = [lastDayKey, ...WEEK_DAYS.map(({ key }) => key)].find((key) => week[key].active);
  const errors = useMemo(() => validateWeek(week), [week]);

  const changeDay = (dayKey: string, change: (day: DayHours) => DayHours) => {
    setLastDayKey(dayKey);
    setDraft((current) => ({ ...current, [dayKey]: change(current[dayKey] ?? saved[dayKey]) }));
  };

  const onSave = async () => {
    if (Object.keys(errors).length > 0) {
      toast.error('Corrija os dias com erro para salvar.');
      return;
    }
    await save({
      changes: async () => (isDirty ? { operating_hours: await mergeWithSavedWeek(changedDays) } : {}),
      request: ({ operating_hours }) => companyService.updateHours(operating_hours ?? week),
      success: 'Horários salvos!',
      onSaved: () => setDraft({}),
    });
  };

  return {
    week,
    errors,
    isAllClosed: Object.values(week).every((day) => !day.active),
    copyFromLabel: WEEK_DAYS.find(({ key }) => key === copyFrom)?.label,
    toggleDay: (dayKey: string) => changeDay(dayKey, (day) => ({ ...day, active: !day.active })),
    toggleBreak: (dayKey: string) => changeDay(dayKey, toggleBreak),
    copyToOthers: () => copyFrom && setDraft(copyToOtherDays(week, copyFrom)),
    target,
    targetTime: target ? getTime(week[target.dayKey], target.field) : null,
    openPicker: (dayKey: string, field: TimeField) => setTarget({ dayKey, field }),
    closePicker: () => setTarget(null),
    pickTime: (time: Time) => {
      if (target) changeDay(target.dayKey, (day) => setTime(day, target.field, time));
    },
    onSave,
    isSaving,
    canSave,
    isDirty,
  };
}
