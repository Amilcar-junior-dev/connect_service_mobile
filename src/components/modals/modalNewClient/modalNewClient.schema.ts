import { z } from 'zod';

import { isValidBirthDate } from '~/utils/birthDate';
import { isValidPhone } from '~/utils/phone';

export const ClientSchema = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório').min(2, 'Mínimo de 2 caracteres'),
  phone: z.string().min(1, 'Telefone é obrigatório').refine(isValidPhone, 'Informe um telefone válido com DDD'),
  birth_date: z.string().refine((val) => !val || isValidBirthDate(val), 'Data de nascimento inválida'),
  email: z
    .string()
    .trim()
    .refine((val) => !val || z.email().safeParse(val).success, 'E-mail inválido'),
  notes: z.string().trim(),
});

export type ClientFormType = z.infer<typeof ClientSchema>;
