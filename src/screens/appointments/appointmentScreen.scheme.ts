import { z } from 'zod';

import { CustomSelectOption } from '~/components/inputs/selectInput/customSelectDropdown.scheme';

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
    notes: z.string().trim().max(200, 'A nota precisa ter até 200 caracteres'),
  })
  .refine(({ date, time }) => date && time, { message: 'Selecione a data e a hora', path: ['time'] });

export type AppointmentFormValues = z.input<typeof AppointmentSchema>;
