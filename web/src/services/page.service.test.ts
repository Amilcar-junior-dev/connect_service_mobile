import { describe, expect, it, vi } from 'vitest';

import { answers, CODE, fakeDatabase } from '~/testing/fakeDatabase';

import { NoAnswerError } from './database';
import { pageService } from './page.service';

const BOOK = {
  slug: 'navalha', code: CODE, serviceIds: ['s'], employeeId: null, date: '2030-01-08', time: '10:00', name: ' Ana ', phone: '1', email: ' ',
  birthDate: '', notes: '', answer: '', payment: null, price: null, minutes: 30,
};

describe('serviço da página', () => {
  it('TDD-31: só as cinco funções são chamadas, e só com a chave pública', async () => {
    const database = fakeDatabase();
    await pageService.company('navalha');
    await pageService.slots({ slug: 'navalha', serviceIds: ['s'], employeeId: null, from: '2030-01-07', days: 28 });
    await pageService.book(BOOK);
    await pageService.booking(CODE);
    await pageService.cancel(CODE);
    expect(database.requests.map((request) => request.url)).toEqual(
      ['page_company', 'page_slots', 'page_book', 'page_booking', 'page_cancel'].map((name) => `https://banco.teste/rest/v1/rpc/${name}`),
    );
    database.requests.forEach(({ init }) => {
      expect(init.method).toBe('POST');
      expect(init.headers).toEqual({ 'Content-Type': 'application/json', apikey: 'chave-publica-de-teste' });
    });
    expect(database.callsTo('page_book')[0]).toMatchObject({ p_name: 'Ana', p_email: null, p_notes: null });
  });

  it('erro do servidor e resposta estranha contam como sem resposta', async () => {
    for (const response of [new Response('{}', { status: 500 }), new Response('null'), new Response('<html>'), new Response('{"a":1}')]) {
      vi.stubGlobal('fetch', async () => response);
      await expect(pageService.company('navalha')).rejects.toBeInstanceOf(NoAnswerError);
    }
  });

  it('desiste depois de 15 segundos', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('cancelado')))));
    let result = 'esperando';
    const call = pageService.booking(CODE).catch((error: unknown) => {
      result = error instanceof NoAnswerError ? 'sem resposta' : 'outro erro';
    });
    await vi.advanceTimersByTimeAsync(14_900);
    expect(result).toBe('esperando');
    await vi.advanceTimersByTimeAsync(200);
    await call;
    expect(result).toBe('sem resposta');
  });

  it('entende uma recusa como resposta, não como erro', async () => {
    fakeDatabase({ page_company: answers.company_not_found });
    expect(await pageService.company('x')).toEqual({ ok: false, reason: 'not_found' });
  });
});
