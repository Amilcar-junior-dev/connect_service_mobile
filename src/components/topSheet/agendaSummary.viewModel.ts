import { useAgendaStore } from '~/store/useAgendaStore';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { AgendaPeriod, formatMoney, getPeriodRange, summarize } from '~/utils/agenda';
import { toBrDate } from '~/utils/localDate';

const PERIODS: { key: AgendaPeriod; label: string }[] = [
  { key: 'day', label: 'Dia' },
  { key: 'week', label: 'Semana' },
  { key: 'month', label: 'Mês' },
];

/** Quantidade e valor previsto do período do dia tocado, com o mesmo filtro da agenda. */
export function useAgendaSummaryViewModel() {
  const { selectedDate, employeeId, period, isValueHidden, setPeriod, toggleValue } = useAgendaStore();
  const appointments = useAppointmentStore((state) => state.months[selectedDate.slice(0, 7)]);
  const hasLoadError = useAppointmentStore((state) => state.hasLoadError);
  const active = useEmployeeStore((state) => state.employees).filter((employee) => employee.active);
  const filterId = active.length > 1 && active.some(({ id }) => id === employeeId) ? employeeId : null;

  const { from, to } = getPeriodRange(selectedDate, period);
  const shown = appointments?.filter((item) => !filterId || item.employee_id === filterId);
  // Sem a agenda, nada de R$ 0,00: pareceria um valor real
  const summary = shown && summarize(shown, { from, to });

  return {
    periods: PERIODS,
    period,
    setPeriod,
    rangeLabel: from === to ? toBrDate(from) : `${toBrDate(from)} a ${toBrDate(to)}`,
    count: summary ? String(summary.count) : null,
    value: summary ? (isValueHidden ? '•••••' : formatMoney(summary.total)) : null,
    emptyMessage: hasLoadError ? 'Não foi possível carregar o resumo.' : 'Carregando o resumo...',
    isValueHidden,
    toggleValue,
  };
}
