import { useEffect, useState } from 'react';

import { PaymentMethod } from '~/models/appointment.model';
import { Company } from '~/models/company.model';
import { companyService } from '~/services/companyService';
import { useEmployeeStore } from '~/store/useEmployeeStore';

import { useSectionSave } from '../useSectionSave';
import { diffSettings, inOrder, Settings, toSettings } from './bookingRules.fields';

export function useBookingRulesSectionViewModel(company: Company, isOpen: boolean) {
  const { save, isSaving, canSave } = useSectionSave();
  const [changes, setChanges] = useState<Partial<Settings>>({});
  const [questionError, setQuestionError] = useState<string>();
  const activeCount = useEmployeeStore((state) => state.employees.filter(({ active }) => active).length);
  const fetchEmployees = useEmployeeStore((state) => state.fetchEmployees);

  useEffect(() => {
    if (isOpen) fetchEmployees();
  }, [isOpen, fetchEmployees]);

  const saved = toSettings(company);
  const settings = { ...saved, ...changes };
  // Espaço nas pontas não é mudança, mas continua no campo enquanto a pessoa digita
  const toSave = diffSettings(saved, { ...settings, booking_question: settings.booking_question?.trim() || null });
  const isAsking = settings.booking_question_field !== 'off';

  const update = (values: Partial<Settings>) => {
    setQuestionError(undefined);
    setChanges((current) => ({ ...current, ...values }));
  };

  return {
    settings,
    select: <Key extends keyof Settings>(field: Key, value: Settings[Key]) => update({ [field]: value }),
    togglePayment: (method: PaymentMethod) => {
      const methods = settings.booking_payment_methods;
      update({
        booking_payment_methods: inOrder(methods.includes(method) ? methods.filter((item) => item !== method) : [...methods, method]),
      });
    },
    questionError,
    showsQuestion: isAsking,
    // Com um só, não há o que escolher
    showsEmployeeChoice: activeCount > 1,
    hasPayment: settings.booking_payment_methods.length > 0,
    onSave: () => {
      if (isAsking && !settings.booking_question?.trim()) {
        setQuestionError('Escreva a pergunta');
        return;
      }
      save({
        changes: () => toSave,
        request: companyService.updateBookingRules,
        success: 'Regras do agendamento salvas!',
        onSaved: () => setChanges({}),
      });
    },
    onDiscard: () => {
      setQuestionError(undefined);
      setChanges({});
    },
    isSaving,
    canSave,
    isDirty: Object.keys(toSave).length > 0,
  };
}
