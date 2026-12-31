import { z } from 'zod';

import { isValidPhone } from '~/utils/phone';

export const EmployeeSchema = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório').min(2, 'Mínimo de 2 caracteres'),
  phone: z.string().refine((value) => !value || isValidPhone(value), 'Informe um telefone válido com DDD'),
});

export type EmployeeFormType = z.infer<typeof EmployeeSchema>;
