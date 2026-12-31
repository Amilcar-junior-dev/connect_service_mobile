import { z } from 'zod';

import { CustomSelectOption } from '~/components/inputs/selectInput/customSelectDropdown.scheme';
import { AppointmentFormValues } from '~/screens/appointments/appointmentScreen.scheme';

/** Um rascunho esquecido por mais tempo que isso já não ajuda. */
export const DRAFT_LIFE_MS = 24 * 60 * 60_000;

const option = z.custom<CustomSelectOption>((value) => {
  const { id, label } = (value ?? {}) as Partial<CustomSelectOption>;
  return (typeof id === 'string' || typeof id === 'number') && typeof label === 'string';
});

const DraftSchema = z.strictObject({
  form: z.strictObject({
    client: option.nullable(),
    services: z.array(option),
    employee: option.nullable(),
    date: z.string().nullable(),
    time: z.string().nullable(),
    total: z.string().nullable(),
    repeat: z.enum(['weekly', 'biweekly', 'monthly']).nullable(),
    repeatUntil: z.string(),
    notes: z.string(),
  }),
  /** O dono escolheu o profissional. Falso quando foi o app, por só haver um. */
  isEmployeeChosen: z.boolean(),
  /** Ids do envio: repetir um que ficou sem resposta não duplica. */
  mainId: z.string(),
  series: z.strictObject({ id: z.string(), others: z.array(z.string()), mayBeSaved: z.boolean() }),
  changedAt: z.number(),
  /** Quando avisar que não foi salvo. Nulo com o formulário aberto. */
  remindAt: z.number().nullable(),
  /** O celular aceitou o aviso, e vai mostrá-lo se o app não estiver aberto. */
  hasNotification: z.boolean(),
  hasReminded: z.boolean(),
});

export type AppointmentDraft = z.infer<typeof DraftSchema>;
export type DraftContent = Pick<AppointmentDraft, 'form' | 'isEmployeeChosen' | 'mainId' | 'series'>;

/** Nulo quando o que está gravado é ilegível ou de outra versão do app. */
export const parseDraft = (saved: unknown): AppointmentDraft | null => DraftSchema.safeParse(saved).data ?? null;

export const isExpired = ({ changedAt }: AppointmentDraft, now: number): boolean => now - changedAt >= DRAFT_LIFE_MS;

/** A data sugerida e o profissional escolhido pelo app não contam: ninguém preencheu nada. */
export const hasContent = (form: AppointmentFormValues, isEmployeeChosen: boolean): boolean =>
  form.client !== null ||
  form.services.length > 0 ||
  form.total !== null ||
  form.repeat !== null ||
  form.notes.trim() !== '' ||
  (isEmployeeChosen && form.employee !== null);

/** Ex.: "Ana Lima · Corte". Vazio quando nem cliente nem serviço foram escolhidos. */
export const describeDraft = ({ form }: AppointmentDraft): string =>
  [form.client?.label, form.services.map(({ label }) => label).join(', ')].filter(Boolean).join(' · ');
