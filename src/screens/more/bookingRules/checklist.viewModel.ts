import { useEffect, useState } from 'react';

import { router } from 'expo-router';

import { Company } from '~/models/company.model';
import { loadServices } from '~/store/loadServices';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useServiceStore } from '~/store/useServiceStore';
import { TeamReminder, useTeamReviewStore } from '~/store/useTeamReviewStore';
import { readWeekHours } from '~/utils/workingHours';

import { SectionKey } from '../moreScreen.viewModel';

interface ChecklistItem {
  text: string;
  shortcut: string;
  onOpen: () => void;
  /** Só nos lembretes: some até a quantidade de profissionais ativos mudar. */
  onReviewed?: () => void;
}

interface ChecklistOptions {
  company: Company;
  isOpen: boolean;
  onOpenSection: (section: SectionKey) => void;
}

/** O que falta para a página funcionar bem. Orienta, mas não impede ligar. */
export function useChecklistViewModel({ company, isOpen, onOpenSection }: ChecklistOptions): ChecklistItem[] {
  const services = useServiceStore((state) => state.services);
  const employees = useEmployeeStore((state) => state.employees);
  const { reviewed, markReviewed } = useTeamReviewStore();
  const [isServiceListKnown, setIsServiceListKnown] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    loadServices()
      .then(() => setIsServiceListKnown(true))
      // Sem a lista, não dá para dizer que falta serviço
      .catch(() => undefined);
  }, [isOpen]);

  const active = employees.filter((employee) => employee.active);
  const items: ChecklistItem[] = [];

  const hasService = services.some(({ time_hours, time_minuts }) => time_hours * 60 + time_minuts > 0);
  if (!hasService && (isServiceListKnown || services.length > 0)) {
    items.push({
      text: 'Cadastre um serviço com duração. Sem isso, não há o que marcar.',
      shortcut: 'Abrir Serviços',
      onOpen: () => router.navigate('/services'),
    });
  }
  if (!Object.values(readWeekHours(company.operating_hours)).some((day) => day.active)) {
    items.push({
      text: 'Defina os horários de atendimento.',
      shortcut: 'Abrir Horários de atendimento',
      onOpen: () => onOpenSection('horarios'),
    });
  }

  const addTeamReminder = (reminder: TeamReminder, text: string) => {
    if (active.length <= 1 || reviewed[reminder] === active.length) return;
    items.push({
      text,
      shortcut: 'Abrir Equipe',
      onOpen: () => onOpenSection('equipe'),
      onReviewed: () => markReviewed(reminder, active.length),
    });
  };
  addTeamReminder('services', 'Confira o que cada profissional faz.');
  if (active.some(({ is_owner }) => is_owner)) {
    addTeamReminder('owner', 'Você aparece como profissional. Se não atende, desative-se na Equipe.');
  }

  if (!company.contact_phone) {
    items.push({
      text: 'Preencha o telefone: é ele que o cliente usa fora do prazo.',
      shortcut: 'Abrir Dados da empresa',
      onOpen: () => onOpenSection('dados'),
    });
  }
  return items;
}
