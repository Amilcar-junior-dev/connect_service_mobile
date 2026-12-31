import { isValidBirthDate } from '@app/birthDate';
import { isValidPhone, normalizePhone } from '@app/phone';

import type { FieldMode, FieldName, PaymentMethod, Rules } from '~/models/page.model';

export interface Details {
  name: string;
  phone: string;
  email: string;
  birthDate: string;
  notes: string;
  answer: string;
  payment: PaymentMethod | null;
}

export const EMPTY_DETAILS: Details = { name: '', phone: '', email: '', birthDate: '', notes: '', answer: '', payment: null };

export type FieldErrors = Partial<Record<FieldName, string>>;

export const FIELD_MESSAGES: Record<FieldName, string> = {
  name: 'Informe seu nome.',
  phone: 'Informe o celular com DDD.',
  email: 'Informe um e-mail válido.',
  birth_date: 'Informe uma data válida.',
  answer: 'Preencha este campo.',
  notes: 'Preencha este campo.',
  payment_method: 'Escolha como vai pagar.',
};

/** Ordem em que aparecem na tela; o foco vai para o primeiro com erro. */
export const FIELD_ORDER: FieldName[] = ['name', 'phone', 'email', 'birth_date', 'answer', 'notes', 'payment_method'];

// A mesma regra do banco, em page_book
const EMAIL = /^(?!\.)(?!.*\.\.)[A-Za-z0-9_'+.-]*[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

const isMissing = (mode: FieldMode, value: string): boolean => mode === 'required' && !value.trim();

export function validateDetails(details: Details, rules: Rules, today: string): FieldErrors {
  const [year, month, day] = today.split('-').map(Number);
  const name = details.name.trim();
  const email = details.email.trim();
  const birthDate = details.birthDate.trim();
  const wrong: Record<FieldName, boolean> = {
    name: name.length < 2 || !/\p{L}/u.test(name),
    phone: !isValidPhone(details.phone),
    email: rules.email !== 'off' && (isMissing(rules.email, email) || (email !== '' && !EMAIL.test(email))),
    birth_date:
      rules.birth_date !== 'off' &&
      (isMissing(rules.birth_date, birthDate) || (birthDate !== '' && !isValidBirthDate(birthDate, new Date(year, month - 1, day)))),
    answer: isMissing(rules.answer, details.answer),
    notes: isMissing(rules.notes, details.notes),
    payment_method: rules.payment_methods.length > 0 && !(details.payment && rules.payment_methods.includes(details.payment)),
  };
  return errorsFor(FIELD_ORDER.filter((field) => wrong[field]));
}

export const errorsFor = (fields: FieldName[]): FieldErrors =>
  Object.fromEntries(fields.map((field) => [field, FIELD_MESSAGES[field]]));

/** Formata enquanto digita. Aceita colar com +55 ou com zero antes do DDD. */
export function maskPhone(value: string, previous: string): string {
  if (/^\+5?5?$/.test(value)) return value;
  const before = previous.replace(/\D/g, '');
  const typed = value.replace(/\D/g, '');
  // DDD 55 existe: um dígito a mais depois do número completo não pode virar código do país
  if (before.length === 11 && typed.length === 12 && typed.startsWith(before)) return previous;
  const digits = (value.trim().startsWith('+55') ? typed.slice(2) : normalizePhone(typed)).replace(/^0+/, '').slice(0, 11);
  if (digits.length < 3) return digits;
  const split = digits.length > 10 ? 7 : 6;
  const end = digits.slice(split);
  return `(${digits.slice(0, 2)}) ${digits.slice(2, split)}${end ? `-${end}` : ''}`;
}

export function maskBirthDate(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}
