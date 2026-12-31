import { useCallback, useEffect, useMemo, useState } from 'react';

import { AppState } from 'react-native';

import dayjs from 'dayjs';
import { useFocusEffect } from 'expo-router';

import { useAgendaList } from '~/components/agendaFilter/useAgendaList';
import { usePullToRefresh } from '~/hooks/usePullToRefresh';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useBookingInboxStore } from '~/store/useBookingInboxStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { describeDate, formatMoney, isOverdue, summarize } from '~/utils/agenda';
import { getListDays, MAX_EXTRA_WEEKS } from '~/utils/agendaDays';
import { todayIso } from '~/utils/localDate';
import { openNewAppointment } from '~/utils/openNewAppointment';

const MAX_OVERDUE = 20;
const REFRESH_MS = 60_000;

/** Agenda da Home: o dia tocado e os próximos, dias marcados e atendimentos para concluir. */
export function useCalendarViewModel() {
  const { selectedDate, months, employees, filterId, hasListFilter, loaded, ofTeam, shown } = useAgendaList();
  const openDays = useAgendaStore((state) => state.openDays);
  const extraWeeks = useAgendaStore((state) => state.extraWeeks);
  const isValueHidden = useAgendaStore((state) => state.isValueHidden);
  const selectDate = useAgendaStore((state) => state.selectDate);
  const { toggleDay, showNextWeek, clearFilters } = useAgendaStore.getState();
  const savedMonths = useAppointmentStore((state) => state.months);
  const openUntilToday = useAppointmentStore((state) => state.openUntilToday);
  const isLoading = useAppointmentStore((state) => state.isLoading);
  const hasLoadError = useAppointmentStore((state) => state.hasLoadError);
  const fetchMonths = useAppointmentStore((state) => state.fetchMonths);
  const fetchEmployees = useEmployeeStore((state) => state.fetchEmployees);
  const fetchInbox = useBookingInboxStore((state) => state.fetchInbox);
  const [isOverdueOpen, setIsOverdueOpen] = useState(false);
  const [now, setNow] = useState(() => dayjs());

  const load = useCallback(() => {
    setNow(dayjs());
    // O que chegou pela página muda a agenda e o número no sino
    return Promise.all([fetchInbox(), fetchMonths(months)]);
  }, [fetchInbox, fetchMonths, months]);
  const { isRefreshing, onRefresh } = usePullToRefresh(load);

  // Também ao voltar para a Home: um aviso aberto pode ser de um agendamento que a agenda ainda não tem
  useFocusEffect(
    useCallback(() => {
      load();
      // Com a Home parada, é assim que um agendamento feito pela página aparece
      const timer = setInterval(() => {
        if (AppState.currentState !== 'active' || useAppointmentStore.getState().isLoading) return;
        fetchInbox();
        fetchMonths(months, { isAutomatic: true });
      }, REFRESH_MS);
      return () => clearInterval(timer);
    }, [load, fetchInbox, fetchMonths, months])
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

  const overdue = useMemo(
    () => openUntilToday.filter((item) => (!filterId || item.employee_id === filterId) && isOverdue(item, now)),
    [openUntilToday, filterId, now]
  );
  // Em texto: uma busca sem mudança nos dias mantém a referência, e o calendário não é redesenhado
  const busyDays = loaded
    .filter(
      ({ status, employee_id }) =>
        status !== 'canceled' && status !== 'no_show' && (!filterId || employee_id === filterId)
    )
    .map(({ appointment_date }) => appointment_date);
  const markedDays = [...new Set(busyDays)].sort().join();
  const markedDates = useMemo(
    () => Object.fromEntries(markedDays.split(',').filter(Boolean).map((day) => [day, { marked: true }])),
    [markedDays]
  );
  const describeDay = (date: string, found: number): string => {
    const all = ofTeam.filter(({ appointment_date }) => appointment_date === date);
    if (hasListFilter) return `Mostrando ${found} de ${all.length} ${all.length === 1 ? 'agendamento' : 'agendamentos'}`;
    const { count, total } = summarize(all, { from: date, to: date });
    return `${count} ${count === 1 ? 'atendimento' : 'atendimentos'}${isValueHidden ? '' : ` · ${formatMoney(total)}`}`;
  };
  const days = getListDays(selectedDate, shown).map((date) => {
    const appointments = shown.filter(({ appointment_date }) => appointment_date === date);
    return {
      date,
      title: describeDate(date),
      summary: describeDay(date, appointments.length),
      isOpen: openDays.includes(date),
      appointments,
      toggle: () => toggleDay(date),
      add: () => {
        openNewAppointment(date);
      },
    };
  });

  return {
    selectedDate,
    // O calendário também avisa quando a data muda pelo app: repetir fecharia os dias abertos
    handleDayPress: (date: string) => {
      if (date !== useAgendaStore.getState().selectedDate) selectDate(date);
    },
    days,
    hasNoMatch: hasListFilter && shown.length === 0,
    emptyMessage: hasListFilter ? 'Nenhum atendimento com estes filtros.' : 'Nenhum agendamento neste dia.',
    clearFilters,
    canShowMore: extraWeeks < MAX_EXTRA_WEEKS,
    showNextWeek,
    hasData: savedMonths[months[0]] !== undefined,
    isLoadingMore: isLoading && months.some((month) => savedMonths[month] === undefined),
    isLoading,
    isRefreshing,
    onRefresh,
    hasLoadError,
    load,
    overdueCount: overdue.length,
    // Quem nunca conclui acumula centenas: mostra os mais antigos, e os outros aparecem conforme são resolvidos
    overdue: overdue.slice(0, MAX_OVERDUE),
    isOverdueOpen,
    toggleOverdue: () => setIsOverdueOpen((current) => !current),
    markedDates,
    showEmployee: employees.length > 0 && !filterId,
    isValueHidden,
  };
}
