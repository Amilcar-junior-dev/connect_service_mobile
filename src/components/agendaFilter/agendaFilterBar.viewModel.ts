import { useAgendaStore } from '~/store/useAgendaStore';
import { useModalStore } from '~/store/useModalStore';
import { STATUS_LABELS } from '~/utils/agenda';
import { ORIGIN_LABELS } from '~/utils/agendaFilter';

import { useAgendaList } from './useAgendaList';

interface FilterTag {
  label: string;
  remove: () => void;
}

/** Botão de filtro da Home e as etiquetas do que está ativo. */
export function useAgendaFilterBarViewModel() {
  const { employees, filterId, statuses, origin } = useAgendaList();
  const { selectEmployee, toggleStatus, toggleOrigin } = useAgendaStore.getState();
  const openModal = useModalStore((state) => state.openModal);
  const employee = employees.find(({ id }) => id === filterId);

  const tags: FilterTag[] = [
    ...(employee ? [{ label: employee.name, remove: () => selectEmployee(null) }] : []),
    ...statuses.map((status) => ({ label: STATUS_LABELS[status], remove: () => toggleStatus(status) })),
    ...(origin ? [{ label: ORIGIN_LABELS[origin], remove: () => toggleOrigin(origin) }] : []),
  ];

  return {
    tags,
    label: tags.length === 0 ? 'Filtros' : `Filtros, ${tags.length} ${tags.length === 1 ? 'ativo' : 'ativos'}`,
    openFilters: () => openModal('FILTER'),
  };
}
