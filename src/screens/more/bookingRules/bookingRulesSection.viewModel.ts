import { useState } from 'react';

import { BookingRules, Company } from '~/models/company.model';
import { companyService } from '~/services/companyService';

import { useSectionSave } from '../useSectionSave';

const HOUR = 60;

export const RULE_FIELDS: { field: keyof BookingRules; label: string; help: string; options: { value: number; label: string }[] }[] = [
  {
    field: 'booking_min_notice_minutes',
    label: 'Antecedência mínima',
    help: 'Tempo entre o pedido do cliente e o horário escolhido',
    options: [
      { value: 0, label: 'Sem limite' },
      { value: 30, label: '30 min' },
      { value: HOUR, label: '1 h' },
      { value: 2 * HOUR, label: '2 h' },
      { value: 4 * HOUR, label: '4 h' },
      { value: 24 * HOUR, label: '24 h' },
    ],
  },
  {
    field: 'booking_window_days',
    label: 'Agenda aberta',
    help: 'Até quantos dias à frente o cliente pode agendar',
    options: [15, 30, 60, 90].map((value) => ({ value, label: `${value} dias` })),
  },
  {
    field: 'cancel_deadline_minutes',
    label: 'Prazo para cancelar',
    help: 'Até quanto tempo antes o cliente pode cancelar pelo link',
    options: [
      { value: 0, label: 'Sem limite' },
      ...[1, 2, 4, 24, 48].map((hours) => ({ value: hours * HOUR, label: `${hours} h` })),
    ],
  },
];

const toRules = (company: Company): BookingRules => ({
  booking_min_notice_minutes: company.booking_min_notice_minutes ?? 60,
  booking_window_days: company.booking_window_days ?? 60,
  cancel_deadline_minutes: company.cancel_deadline_minutes ?? 120,
});

export function useBookingRulesSectionViewModel(company: Company) {
  const { save, isSaving, canSave } = useSectionSave();
  const [changes, setChanges] = useState<Partial<BookingRules>>({});
  const saved = toRules(company);
  const rules = { ...saved, ...changes };

  return {
    rules,
    select: (field: keyof BookingRules, value: number) => setChanges((current) => ({ ...current, [field]: value })),
    onSave: () =>
      save({
        changes: (): Partial<BookingRules> =>
          Object.fromEntries(Object.entries(rules).filter(([field, value]) => value !== saved[field as keyof BookingRules])),
        request: companyService.updateBookingRules,
        success: 'Regras do agendamento salvas!',
        onSaved: () => setChanges({}),
      }),
    isSaving,
    canSave,
    isDirty: RULE_FIELDS.some(({ field }) => rules[field] !== saved[field]),
  };
}
