import { useMemo, useState } from 'react';

import { DayHours, WeekHours } from '~/models/company.model';
import {
  copyToOtherDays,
  getTime,
  setTime,
  Time,
  TimeField,
  toggleBreak,
  validateWeek,
  WEEK_DAYS,
} from '~/utils/workingHours';

/** Semana em edição: guarda só os dias mexidos, por cima do que está salvo. */
export function useWeekDraft(saved: WeekHours, validate: (week: WeekHours) => Record<string, string> = validateWeek) {
  const [draft, setDraft] = useState<WeekHours>({});
  const [target, setTarget] = useState<{ dayKey: string; field: TimeField } | null>(null);
  const [lastDayKey, setLastDayKey] = useState('segunda');

  const week = useMemo(() => ({ ...saved, ...draft }), [saved, draft]);
  const errors = useMemo(() => validate(week), [validate, week]);
  const changedDays = Object.fromEntries(
    Object.entries(draft).filter(([key, day]) => JSON.stringify(day) !== JSON.stringify(saved[key]))
  );
  // Um dia fechado não serve de modelo para copiar
  const copyFrom = [lastDayKey, ...WEEK_DAYS.map(({ key }) => key)].find((key) => week[key].active);

  const changeDay = (dayKey: string, change: (day: DayHours) => DayHours) => {
    setLastDayKey(dayKey);
    setDraft((current) => ({ ...current, [dayKey]: change(current[dayKey] ?? saved[dayKey]) }));
  };

  return {
    week,
    errors,
    changedDays,
    hasErrors: Object.keys(errors).length > 0,
    isDirty: Object.keys(changedDays).length > 0,
    reset: () => setDraft({}),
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
  };
}

export type WeekDraft = ReturnType<typeof useWeekDraft>;
