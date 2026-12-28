import { z } from 'zod';

import { CustomSelectOption } from '~/components/inputs/selectInput/customSelectDropdown.scheme';
import { toBrDate, toIsoDate } from '~/utils/localDate';
import { getLastRepeatDate, getRepeatDates, MAX_REPEAT_MONTHS } from '~/utils/repeat';

const option = (message: string) =>
  z.custom<CustomSelectOption | null>().refine((value) => value !== null && value !== undefined, message);

export const AppointmentSchema = z
  .object({
    client: option('Selecione um cliente'),
    services: z.array(z.custom<CustomSelectOption>()).min(1, 'Selecione pelo menos um serviço'),
    employee: option('Selecione o profissional'),
    date: z.string().nullable(),
    time: z.string().nullable(),
    /** Valor ajustado, como aparece no campo. Nulo acompanha a soma dos serviços. */
    total: z.string().nullable(),
    /** Nulo não repete. */
    repeat: z.enum(['weekly', 'biweekly', 'monthly']).nullable(),
    /** DD/MM/AAAA */
    repeatUntil: z.string(),
    notes: z.string().trim().max(200, 'A nota precisa ter até 200 caracteres'),
  })
  .refine(({ date, time }) => date && time, { message: 'Selecione a data e a hora', path: ['time'] })
  .superRefine(({ date, repeat, repeatUntil }, context) => {
    if (!repeat || !date) return;
    const fail = (message: string) => context.addIssue({ code: 'custom', path: ['repeatUntil'], message });
    const until = toIsoDate(repeatUntil);
    if (!until) fail('Data inválida');
    else if (until > getLastRepeatDate(date)) fail(`Repita por até ${MAX_REPEAT_MONTHS} meses, até ${toBrDate(getLastRepeatDate(date))}`);
    else if (getRepeatDates({ start: date, every: repeat, until }).length < 2) fail('Escolha uma data que tenha pelo menos uma repetição');
  });

export type AppointmentFormValues = z.input<typeof AppointmentSchema>;
