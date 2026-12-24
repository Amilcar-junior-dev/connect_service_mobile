import { z } from 'zod';

import { isValidPhone } from '~/utils/phone';
import { isReservedSlug } from '~/utils/slug';

export const ProfileSchema = z.object({
  companyName: z.string().trim().min(2, 'O nome precisa ter 2 caracteres ou mais'),
  slug: z
    .string()
    .trim()
    .min(2, 'O endereço precisa ter 2 caracteres ou mais')
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use só letras minúsculas sem acento, números e hífen')
    .refine((value) => !isReservedSlug(value), 'Este endereço é reservado. Escolha outro'),
  about: z.string().trim().max(200, 'Use até 200 caracteres'),
  email: z
    .string()
    .trim()
    .refine((value) => !value || z.email().safeParse(value).success, 'E-mail inválido'),
  phone: z.string().refine((value) => !value || isValidPhone(value), 'Informe um telefone válido com DDD'),
  address: z.string().trim(),
  city: z.string().trim(),
  state: z.string().trim(),
  zipCode: z.string().trim(),
  instagram: z.string().trim(),
  facebook: z.string().trim(),
  primaryColor: z.string(),
});

export type ProfileForm = z.infer<typeof ProfileSchema>;
