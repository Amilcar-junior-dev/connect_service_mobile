import { useMemo } from 'react';

import { Appointment } from '~/models/appointment.model';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { getListEnd, getListMonths } from '~/utils/agendaDays';
import { matchesFilter } from '~/utils/agendaFilter';

/** Agendamentos listados na Home, antes e depois dos filtros. */
export function useAgendaList() {
  const selectedDate = useAgendaStore((state) => state.selectedDate);
  const extraWeeks = useAgendaStore((state) => state.extraWeeks);
  const employeeId = useAgendaStore((state) => state.employeeId);
  const statuses = useAgendaStore((state) => state.statuses);
  const origin = useAgendaStore((state) => state.origin);
  const savedMonths = useAppointmentStore((state) => state.months);
  const allEmployees = useEmployeeStore((state) => state.employees);

  const end = getListEnd(selectedDate, extraWeeks);
  // Em texto: a referência só muda quando os meses mudam
  const monthsKey = getListMonths(selectedDate, end).join();
  const months = useMemo(() => monthsKey.split(','), [monthsKey]);

  const employees = useMemo(() => allEmployees.filter(({ active }) => active), [allEmployees]);
  const hasTeam = employees.length > 1;
  // Quem foi desativado sai do filtro
  const filterId = hasTeam && employees.some(({ id }) => id === employeeId) ? employeeId : null;

  /** Tudo o que foi buscado, sem repetir o que está nas pontas de dois meses. */
  const loaded = useMemo(() => {
    const byId = new Map<string, Appointment>();
    // O mês do dia tocado por último: em uma diferença, vale ele
    [...months].reverse().forEach((month) => savedMonths[month]?.forEach((item) => byId.set(item.id, item)));
    return [...byId.values()].sort((a, b) =>
      `${a.appointment_date} ${a.start_time}`.localeCompare(`${b.appointment_date} ${b.start_time}`)
    );
  }, [months, savedMonths]);
  const inRange = useMemo(
    () => loaded.filter(({ appointment_date: date }) => date >= selectedDate && date <= end),
    [loaded, selectedDate, end]
  );
  const ofTeam = useMemo(() => inRange.filter((item) => !filterId || item.employee_id === filterId), [inRange, filterId]);
  const shown = useMemo(() => ofTeam.filter((item) => matchesFilter(item, { statuses, origin })), [ofTeam, statuses, origin]);

  return {
    selectedDate,
    months,
    employees: hasTeam ? employees : [],
    filterId,
    statuses,
    origin,
    /** Situação ou origem: mudam só a lista de dias. */
    hasListFilter: statuses.length > 0 || origin !== null,
    loaded,
    inRange,
    ofTeam,
    shown,
  };
}
