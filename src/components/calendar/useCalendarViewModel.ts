import { useCallback, useEffect, useMemo, useState } from 'react';

import { AppState } from 'react-native';

import dayjs from 'dayjs';
import { useFocusEffect } from 'expo-router';

import { usePullToRefresh } from '~/hooks/usePullToRefresh';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useBookingInboxStore } from '~/store/useBookingInboxStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { describeDate, formatMoney, isOverdue, summarize } from '~/utils/agenda';
import { todayIso } from '~/utils/localDate';
import { openNewAppointment } from '~/utils/openNewAppointment';

const MAX_OVERDUE = 20;
const REFRESH_MS = 60_000;

/** Agenda da Home: dia tocado, dias marcados, atendimentos para concluir e filtro por profissional. */
export function useCalendarViewModel() {
  const selectedDate = useAgendaStore((state) => state.selectedDate);
  const employeeId = useAgendaStore((state) => state.employeeId);
  const isValueHidden = useAgendaStore((state) => state.isValueHidden);
  const selectDate = useAgendaStore((state) => state.selectDate);
  const selectEmployee = useAgendaStore((state) => state.selectEmployee);
  const month = selectedDate.slice(0, 7);
  const monthAppointments = useAppointmentStore((state) => state.months[month]);
  const openUntilToday = useAppointmentStore((state) => state.openUntilToday);
  const isLoading = useAppointmentStore((state) => state.isLoading);
  const hasLoadError = useAppointmentStore((state) => state.hasLoadError);
  const fetchMonth = useAppointmentStore((state) => state.fetchMonth);
  const allEmployees = useEmployeeStore((state) => state.employees);
  const fetchEmployees = useEmployeeStore((state) => state.fetchEmployees);
  const fetchInbox = useBookingInboxStore((state) => state.fetchInbox);
  const [isOverdueOpen, setIsOverdueOpen] = useState(false);
  const [now, setNow] = useState(() => dayjs());

  const load = useCallback(() => {
    setNow(dayjs());
    // O que chegou pela página muda a agenda e o número no sino
    return Promise.all([fetchInbox(), fetchMonth(month)]);
  }, [fetchInbox, fetchMonth, month]);
  const { isRefreshing, onRefresh } = usePullToRefresh(load);

  // Também ao voltar para a Home: um aviso aberto pode ser de um agendamento que a agenda ainda não tem
  useFocusEffect(
    useCallback(() => {
      load();
      // Com a Home parada, é assim que um agendamento feito pela página aparece
      const timer = setInterval(() => {
        if (AppState.currentState !== 'active' || useAppointmentStore.getState().isLoading) return;
        fetchInbox();
        fetchMonth(month, { isAutomatic: true });
      }, REFRESH_MS);
      return () => clearInterval(timer);
    }, [load, fetchInbox, fetchMonth, month])
  );

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  // Ao voltar para o app, a agenda pode ter mudado em outro aparelho, e o dia também
  useEffect(() => {
    let lastDay = todayIso();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const today = todayIso();
      if (useAgendaStore.getState().selectedDate === lastDay && lastDay !== today) selectDate(today);
      lastDay = today;
      load();
    });
    return () => subscription.remove();
  }, [load, selectDate]);

  // O relógio anda com a tela aberta: atendimentos terminam e entram em "Para concluir"
  useEffect(() => {
    const timer = setInterval(() => setNow(dayjs()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const employees = useMemo(() => allEmployees.filter(({ active }) => active), [allEmployees]);
  const hasFilter = employees.length > 1;
  // Quem foi desativado sai do filtro
  const filterId = hasFilter && employees.some(({ id }) => id === employeeId) ? employeeId : null;

  const shown = useMemo(
    () => (monthAppointments ?? []).filter((item) => !filterId || item.employee_id === filterId),
    [monthAppointments, filterId]
  );
  const dayAppointments = useMemo(
    () => shown.filter(({ appointment_date }) => appointment_date === selectedDate),
    [shown, selectedDate]
  );
  const overdue = useMemo(
    () => openUntilToday.filter((item) => (!filterId || item.employee_id === filterId) && isOverdue(item, now)),
    [openUntilToday, filterId, now]
  );
  // Em texto: uma busca sem mudança nos dias mantém a referência, e o calendário não é redesenhado
  const busyDays = shown
    .filter(({ status }) => status !== 'canceled' && status !== 'no_show')
    .map(({ appointment_date }) => appointment_date);
  const markedDays = [...new Set(busyDays)].sort().join();
  const markedDates = useMemo(
    () => Object.fromEntries(markedDays.split(',').filter(Boolean).map((day) => [day, { marked: true }])),
    [markedDays]
  );
  const { count, total } = summarize(dayAppointments, { from: selectedDate, to: selectedDate });

  return {
    selectedDate,
    handleDayPress: selectDate,
    title: describeDate(selectedDate),
    dayTotal: `${count} ${count === 1 ? 'atendimento' : 'atendimentos'}${isValueHidden ? '' : ` · ${formatMoney(total)}`}`,
    hasData: monthAppointments !== undefined,
    isLoading,
    isRefreshing,
    onRefresh,
    hasLoadError,
    load,
    dayAppointments,
    overdueCount: overdue.length,
    // Quem nunca conclui acumula centenas: mostra os mais antigos, e os outros aparecem conforme são resolvidos
    overdue: overdue.slice(0, MAX_OVERDUE),
    isOverdueOpen,
    toggleOverdue: () => setIsOverdueOpen((current) => !current),
    markedDates,
    employees: hasFilter ? employees : [],
    employeeId: filterId,
    selectEmployee,
    showEmployee: hasFilter && !filterId,
    isValueHidden,
    addAppointment: () => openNewAppointment(selectedDate),
  };
}
