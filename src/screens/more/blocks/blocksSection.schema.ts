import { z } from 'zod';

import { todayIso, toIsoDate } from '~/utils/localDate';

export const BlockSchema = z
  .object({
    startDate: z.string(),
    endDate: z.string(),
    isAllDay: z.boolean(),
    startTime: z.string(),
    endTime: z.string(),
    reason: z.string().trim().max(60, 'Use até 60 caracteres'),
  })
  .superRefine((form, context) => {
    const fail = (path: string, message: string) => context.addIssue({ code: 'custom', path: [path], message });
    const start = toIsoDate(form.startDate);
    // Sem data final, a folga é de um dia só
    const end = form.endDate ? toIsoDate(form.endDate) : start;
    if (!start) fail('startDate', 'Data inválida');
    if (form.endDate && !end) fail('endDate', 'Data inválida');
    if (start && end && end < start) fail('endDate', 'O fim não pode ser antes do início');
    else if (end && end < todayIso()) fail(form.endDate ? 'endDate' : 'startDate', 'Esta data já passou');
    if (!form.isAllDay && form.startTime >= form.endTime) fail('endTime', 'O início precisa ser antes do fim');
  });

export type BlockForm = z.infer<typeof BlockSchema>;
