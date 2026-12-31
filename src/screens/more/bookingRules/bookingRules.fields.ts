import { PaymentMethod } from '~/models/appointment.model';
import { BookingRules, Company, FieldMode, PageSettings } from '~/models/company.model';

export type Settings = BookingRules & PageSettings;

export const QUESTION_MAX_LENGTH = 80;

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

export const YES_NO = [
  { value: true, label: 'Sim' },
  { value: false, label: 'Não' },
];

export const FIELD_MODES: { value: FieldMode; label: string }[] = [
  { value: 'off', label: 'Não pedir' },
  { value: 'optional', label: 'Opcional' },
  { value: 'required', label: 'Obrigatório' },
];

export const CLIENT_FIELDS = [
  { field: 'booking_email_field', label: 'E-mail' },
  { field: 'booking_birth_field', label: 'Data de nascimento' },
  { field: 'booking_notes_field', label: 'Observação' },
  { field: 'booking_question_field', label: 'Pergunta sua' },
] as const;

export const PAYMENT_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'credit', label: 'Cartão de crédito' },
  { value: 'debit', label: 'Cartão de débito' },
  { value: 'cash', label: 'Dinheiro' },
];

/** Sempre na mesma ordem, para marcar e desmarcar não contar como mudança. */
export const inOrder = (methods: PaymentMethod[]): PaymentMethod[] =>
  PAYMENT_OPTIONS.map(({ value }) => value).filter((value) => methods.includes(value));

/** Os padrões são os do banco: a empresa salva no aparelho por uma versão anterior não tem estas colunas. */
export const toSettings = (company: Company): Settings => ({
  booking_min_notice_minutes: company.booking_min_notice_minutes ?? 60,
  booking_window_days: company.booking_window_days ?? 60,
  cancel_deadline_minutes: company.cancel_deadline_minutes ?? 120,
  booking_show_prices: company.booking_show_prices ?? true,
  booking_choose_employee: company.booking_choose_employee ?? true,
  booking_email_field: company.booking_email_field ?? 'optional',
  booking_birth_field: company.booking_birth_field ?? 'off',
  booking_notes_field: company.booking_notes_field ?? 'optional',
  booking_question_field: company.booking_question_field ?? 'off',
  booking_question: company.booking_question ?? null,
  booking_payment_methods: inOrder(company.booking_payment_methods ?? ['pix', 'credit', 'cash']),
});

/** Só o que mudou. A pergunta e o texto vão juntos, porque o banco confere os dois. */
export function diffSettings(saved: Settings, settings: Settings): Partial<Settings> {
  const keys = (Object.keys(settings) as (keyof Settings)[]).filter(
    (key) => JSON.stringify(settings[key]) !== JSON.stringify(saved[key])
  );
  const changed: Partial<Settings> = Object.fromEntries(keys.map((key) => [key, settings[key]]));
  if (!('booking_question_field' in changed || 'booking_question' in changed)) return changed;
  const { booking_question_field, booking_question } = settings;
  return { ...changed, booking_question_field, booking_question };
}
