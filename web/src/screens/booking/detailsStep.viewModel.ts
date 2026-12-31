import type { FieldMode, FieldName, PaymentMethod } from '~/models/page.model';
import { longMoment } from '~/utils/date';
import { maskBirthDate, maskPhone, type Details } from '~/utils/fields';
import { PAYMENT_LABELS } from '~/utils/format';

import type { ReadyFlow } from './bookingFlow.viewModel';
import { cancelRule } from './bookingRules';

type TextKey = Exclude<keyof Details, 'payment'>;

const MASKS: Partial<Record<TextKey, (value: string, previous: string) => string>> = {
  phone: maskPhone,
  birthDate: maskBirthDate,
};

export function useDetailsStepViewModel(flow: ReadyFlow) {
  const { page, choices, errors, errorFocus } = flow;
  const { details } = choices;
  const { rules } = page;

  const change = (field: FieldName, changes: Partial<Details>) => {
    if (flow.isSending) return;
    flow.updateDetails(changes);
    flow.setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const field = (name: FieldName, key: TextKey, options: { label: string; mode: FieldMode; maxLength: number }) => ({
    ...options,
    name,
    value: details[key],
    error: errors[name],
    isLocked: flow.isSending,
    isOptional: options.mode === 'optional',
    onChange: (value: string) => change(name, { [key]: MASKS[key]?.(value, details[key]) ?? value }),
  });

  const fields = {
    name: field('name', 'name', { label: 'Nome', mode: 'required', maxLength: 80 }),
    phone: field('phone', 'phone', { label: 'Celular', mode: 'required', maxLength: 20 }),
    email: field('email', 'email', { label: 'E-mail', mode: rules.email, maxLength: 254 }),
    birthDate: field('birth_date', 'birthDate', { label: 'Data de nascimento', mode: rules.birth_date, maxLength: 10 }),
    answer: field('answer', 'answer', { label: rules.question ?? 'Pergunta', mode: rules.answer, maxLength: 200 }),
    notes: field('notes', 'notes', { label: 'Observação', mode: rules.notes, maxLength: 300 }),
  };
  const cancel = choices.date && choices.time ? cancelRule(page, choices.date, choices.time) : null;

  return {
    title: rules.payment_methods.length ? 'Dados e pagamento' : 'Seus dados',
    fields,
    errorFocus,
    payment: {
      options: rules.payment_methods.map((method) => ({ method, label: PAYMENT_LABELS[method], isChosen: details.payment === method })),
      error: errors.payment_method,
      choose: (payment: PaymentMethod) => change('payment_method', { payment }),
    },
    cancelText: !cancel
      ? ''
      : cancel.isOver
        ? 'Depois de confirmar, não dá para cancelar pela página.'
        : `Dá para cancelar até ${longMoment(cancel.until)}.`,
  };
}
