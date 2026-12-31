import { useEffect, useState } from 'react';

import { BackHandler, Keyboard } from 'react-native';

import { useAgendaList } from '~/components/agendaFilter/useAgendaList';
import { AppointmentStatus } from '~/models/appointment.model';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useModalStore } from '~/store/useModalStore';
import { STATUS_LABELS } from '~/utils/agenda';
import { AppointmentOrigin, ORIGIN_LABELS } from '~/utils/agendaFilter';

/** Abaixo disso, a lista inteira cabe na tela. */
const MIN_TO_SEARCH = 6;
const STATUSES: AppointmentStatus[] = ['confirmed', 'completed', 'canceled', 'no_show'];
const ORIGINS: AppointmentOrigin[] = ['app', 'link'];

const simplify = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

export function useModalAgendaFilterViewModel() {
  const { employees, filterId, statuses, origin, inRange, shown } = useAgendaList();
  const { selectEmployee, toggleStatus, toggleOrigin, clearFilters } = useAgendaStore.getState();
  const closeModal = useModalStore((state) => state.closeModal);
  const [isTeamOpen, setIsTeamOpen] = useState(false);
  const [search, setSearch] = useState('');

  // O botão voltar do Android fecha a janela, e não a tela por baixo
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeModal();
      return true;
    });
    return () => subscription.remove();
  }, [closeModal]);

  // A mesma conta da linha de cada dia: cancelados e faltas ficam de fora
  const active = inRange.filter(({ status }) => status !== 'canceled' && status !== 'no_show');
  const wanted = simplify(search);
  const everyone = { id: null, name: 'Todos os profissionais', avatarUrl: null, count: active.length };
  const people = employees.map(({ id, name, avatar_url }) => ({
    id,
    name,
    avatarUrl: avatar_url,
    count: active.filter(({ employee_id }) => employee_id === id).length,
  }));
  const hasPending = statuses.includes('pending') || inRange.some(({ status }) => status === 'pending');

  return {
    closeModal,
    hasTeam: employees.length > 0,
    employeeName: people.find(({ id }) => id === filterId)?.name ?? everyone.name,
    isTeamOpen,
    toggleTeam: () => {
      Keyboard.dismiss();
      setIsTeamOpen((current) => !current);
    },
    canSearch: employees.length >= MIN_TO_SEARCH,
    search,
    setSearch,
    options: (wanted ? people.filter(({ name }) => simplify(name).includes(wanted)) : [everyone, ...people]).map(
      (option) => ({ ...option, isSelected: option.id === filterId })
    ),
    pickEmployee: (id: string | null) => {
      Keyboard.dismiss();
      selectEmployee(id);
      setIsTeamOpen(false);
      setSearch('');
    },
    // O app e a página gravam como confirmado: pendente só aparece se houver algum
    statuses: [...(hasPending ? (['pending'] as const) : []), ...STATUSES].map((status) => ({
      key: status,
      label: STATUS_LABELS[status],
      isSelected: statuses.includes(status),
      toggle: () => toggleStatus(status),
    })),
    origins: ORIGINS.map((key) => ({
      key,
      label: ORIGIN_LABELS[key],
      isSelected: origin === key,
      toggle: () => toggleOrigin(key),
    })),
    clearFilters,
    resultLabel: `Ver ${shown.length} ${shown.length === 1 ? 'agendamento' : 'agendamentos'}`,
  };
}
