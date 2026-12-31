import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { answers, CODE, fakeDatabase } from '~/testing/fakeDatabase';

import { useManageViewModel } from './manage.viewModel';

async function openManage(answer: unknown) {
  const database = fakeDatabase({ page_booking: answer });
  const { result } = renderHook(() => useManageViewModel(CODE));
  await waitFor(() => expect(result.current.status).not.toBe('loading'));
  return { database, result };
}

describe('ViewModel do meu agendamento', () => {
  it('cada situação tem o seu título, e "Marcar outro horário" só em cancelado e já passou', async () => {
    const cases = [
      [answers.booking, 'open', 'Seu agendamento', null],
      [answers.booking_after_deadline, 'late', 'Seu agendamento', null],
      [answers.cancel, 'canceled', 'Agendamento cancelado', '/navalha'],
      [answers.booking_past, 'past', 'Este agendamento já passou', '/navalha'],
    ] as const;
    for (const [answer, situation, title, newBookingUrl] of cases) {
      const { result } = await openManage(answer);
      expect(result.current).toMatchObject({ situation, title, newBookingUrl });
    }
  });

  it('manter não cancela e fecha a pergunta', async () => {
    const { database, result } = await openManage(answers.booking);
    act(() => result.current.askCancel());
    expect(result.current.isAsking).toBe(true);
    act(() => result.current.keep());
    expect(result.current).toMatchObject({ isAsking: false, hasKept: true });
    expect(database.callsTo('page_cancel')).toEqual([]);
  });

  it('cancelar duas vezes seguidas envia um pedido', async () => {
    const { database, result } = await openManage(answers.booking);
    act(() => {
      result.current.cancel();
      result.current.cancel();
    });
    await waitFor(() => expect(result.current.situation).toBe('canceled'));
    expect(database.callsTo('page_cancel')).toHaveLength(1);
  });
});
