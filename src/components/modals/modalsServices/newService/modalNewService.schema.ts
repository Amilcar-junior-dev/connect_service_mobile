import { z } from 'zod';

export const ServiceSchema = z.object({
  service_name: z.string({error: 'Nome é obrigatório'}).min(3, 'Mínimo de 3 caracteres'),
  description_service: z.string({error: 'Descrição é obrigatório'}).min(1, 'Descrição obrigatório'),
  category: z.object({
    id: z.union([z.string(), z.number()]),
    label: z.string(),
  }, { message: 'Selecione uma categoria' }),
  time_hours: z.coerce
    .number({ error: "Digite um número válido" })
    .int("Não use pontos ou vírgulas, apenas horas inteiras.")
    .min(0, "Não pode ser negativo"),
  time_minuts: z.coerce
    .number({ error: "Digite um número válido" })
    .int("Não use pontos ou vírgulas.")
    .min(0, "Não pode ser negativo")
    .max(59, "Os minutos não podem passar de 59."),
  service_value: z.string({ error: 'Valor do serviço é obrigatório' })
    .min(1, 'Valor do serviço é obrigatório')
    .refine((val) => {
      const clean = val
        .replace(/[^\d,.-]/g, '')
        .replace(/\./g, '')
        .replace(',', '.');
      const num = parseFloat(clean);
      return !isNaN(num) && num > 0;
    }, {
      message: 'O valor do serviço deve ser maior que R$ 0,00',
    }),
}).superRefine((data, ctx) => {
  const totalMinutes = (Number(data.time_hours || 0) * 60) + Number(data.time_minuts || 0);
  
  if (totalMinutes < 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'A duração deve ser de pelo menos 1 minuto',
      path: ['time_minuts'],
    });
  }
  
  if (totalMinutes > 720) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'A duração não pode ultrapassar 12 horas (720 min)',
      path: ['time_hours'],
    });
  }
});

export type ServiceFormType = z.infer<typeof ServiceSchema>;
