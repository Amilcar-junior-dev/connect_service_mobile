import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Booking } from '~/models/page.model';
import { answers, BRUNO, CODE, companyWith, CORTE, fakeDatabase, JANAINA, pendingAnswer } from '~/testing/fakeDatabase';

import { useBookingFlowViewModel, type BookingFlow } from './bookingFlow.viewModel';
import { isSameBooking, reconcile, type Choices } from './bookingRules';

const DETAILS = { name: 'Ana Lima', phone: '(11) 95555-0142', email: '', birthDate: '', notes: '', answer: '', payment: 'pix' as const };
const FILLED = { employeeId: null, date: '2030-01-08', time: '10:00', details: DETAILS };
const GONE = 'Esse profissional não está mais disponível. Escolha outro.';

async function openFlow(initial: Parameters<typeof fakeDatabase>[0] = {}) {
  window.history.replaceState(null, '', '/navalha');
  const database = fakeDatabase(initial);
  const { result } = renderHook(() => useBookingFlowViewModel({ slug: 'navalha', serviceId: null }));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  return { database, result, codes: () => database.callsTo('page_book').map((sent) => sent.p_code) };
}

async function openDetails(initial: Parameters<typeof fakeDatabase>[0] = {}, changes: Partial<Choices> = {}) {
  const opened = await openFlow(initial);
  const { result } = opened;
  act(() => result.current.toggleService(CORTE));
  act(() => result.current.advance());
  act(() => result.current.update({ ...FILLED, ...changes }));
  act(() => result.current.advance());
  expect(result.current.step).toBe(2);
  const confirm = async () => {
    act(() => result.current.advance());
    await waitFor(() => expect(result.current.isSending).toBe(false));
  };
  return { ...opened, confirm };
}

const without = (employeeId: string) => answers.company.employees.filter((employee) => employee.id !== employeeId);
const typed = (flow: BookingFlow) => flow.choices?.details.name;

describe('ViewModel do fluxo', () => {
  it('só avança com o que a etapa exige', async () => {
    const { result } = await openFlow();
    expect(result.current.bar).toMatchObject({ main: 'R$ 0,00', detail: '0 serviços', isDisabled: true });
    act(() => result.current.advance());
    expect(result.current.step).toBe(0);
    act(() => result.current.toggleService(CORTE));
    act(() => result.current.advance());
    expect(result.current.step).toBe(1);
    expect(result.current.bar.isDisabled).toBe(true);
    act(() => result.current.update({ date: '2030-01-08', time: '10:00' }));
    expect(result.current.bar).toMatchObject({ main: 'R$ 48,00', detail: '08/01 às 10:00', isDisabled: false });
  });

  it('dois pedidos seguidos geram um envio, e nada muda enquanto ele não termina', async () => {
    const slow = pendingAnswer();
    const { database, result } = await openDetails({ page_book: () => slow.promise });
    act(() => {
      result.current.advance();
      result.current.advance();
    });
    act(() => {
      result.current.goBackTo(1);
      result.current.update({ time: '11:00' });
    });
    expect(result.current).toMatchObject({ step: 2, isSending: true, choices: { time: '10:00' } });
    expect(database.callsTo('page_book')).toHaveLength(1);
    await act(async () => slow.finish(answers.book_slot_taken));
    expect(result.current).toMatchObject({ step: 1, choices: { time: null, date: '2030-01-08' } });
    expect(typed(result.current)).toBe('Ana Lima');
  });

  it('nunca troca o profissional sem avisar quando o preço ou os campos também mudaram', async () => {
    const cases = [
      { answer: { ...answers.book_changed, price: 52 }, text: `O valor mudou de R$ 48,00 para R$ 52,00. ${GONE}` },
      { answer: { ok: false, reason: 'fields', fields: ['birth_date'] }, text: GONE },
    ];
    for (const { answer, text } of cases) {
      const { database, result, confirm } = await openDetails({ page_book: answer }, { employeeId: BRUNO });
      database.answer('page_company', companyWith({ employees: without(BRUNO) }));
      await confirm();
      expect(result.current).toMatchObject({ step: 1, notice: { text }, choices: { employeeId: null, time: null } });
      expect(typed(result.current)).toBe('Ana Lima');
      expect(database.callsTo('page_book')).toHaveLength(1);
    }
  });

  it('o dono desligou a escolha do profissional: avisa em vez de trocar calado', async () => {
    const { database, result, confirm } = await openDetails({ page_book: answers.book_fields }, { employeeId: BRUNO });
    database.answer('page_company', answers.company_closed_options);
    await confirm();
    expect(result.current).toMatchObject({
      step: 1, notice: { text: 'O estabelecimento passou a escolher o profissional. Confira o horário.' },
    });
  });

  it('serviço que saiu junto com outra recusa volta à etapa 1, sem deixar o botão sem efeito', async () => {
    for (const answer of [answers.book_fields, answers.book_changed]) {
      const { database, result, confirm } = await openDetails({ page_book: answer });
      database.answer('page_company', companyWith({ services: answers.company.services.slice(1) }));
      await confirm();
      expect(result.current).toMatchObject({ step: 0, choices: { serviceIds: [] } });
      expect(result.current.notice?.text).toContain('Um dos serviços não está mais disponível.');
    }
  });

  it('mudança de duração com o preço escondido não cita valor', async () => {
    const company = companyWith({ rules: { show_prices: false }, services: answers.company.services.map((service) => ({ ...service, price: null })) });
    const { database, result, confirm } = await openDetails({ page_company: company, page_book: { ...answers.book_changed, price: null, minutes: 45 } });
    await confirm();
    expect(result.current.notice?.text).toBe('A duração mudou de 30 min para 45 min. Confirme de novo.');
    expect(database.callsTo('page_book')[0].p_price).toBeNull();
  });

  it('dados corrigidos depois de um envio sem resposta: avisa que vale o que foi enviado antes', async () => {
    const { database, result, confirm } = await openDetails({ page_book: 'offline' });
    await confirm();
    act(() => result.current.update({ details: { ...DETAILS, phone: '(11) 95555-9999' } }));
    database.answer('page_book', answers.book_already);
    await confirm();
    expect(result.current.confirmed?.notice).toContain('já estava confirmado com o que você enviou antes');
  });

  it('envio anterior que gravou e foi cancelado não vira confirmação, e o próximo usa código novo', async () => {
    const { database, result, confirm, codes } = await openDetails({ page_book: 'offline' });
    await confirm();
    const canceled = (answers.cancel as { booking: Booking }).booking;
    database.answer('page_book', { ok: true, already: true, booking: canceled });
    await confirm();
    expect(result.current.confirmed).toBeNull();
    expect(result.current.notice?.text).toBe('Seu envio anterior tinha sido gravado, mas foi cancelado. Se ainda quiser este horário, confirme de novo.');
    database.answer('page_book', answers.book);
    await confirm();
    expect(result.current.confirmed?.notice).toBe('');
    const [first, second, third] = codes();
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  it('envio anterior que gravou e já passou volta aos horários', async () => {
    const { result, confirm } = await openDetails({ page_book: { ...answers.booking_past, already: true } });
    await confirm();
    expect(result.current).toMatchObject({ confirmed: null, step: 1, notice: { text: 'Esse horário já passou. Escolha outro.' } });
  });

  it('código guardado de agendamento cancelado não abre a confirmação', async () => {
    window.sessionStorage.setItem('agendamento:navalha', CODE);
    const { result } = await openFlow({ page_booking: { ok: true, booking: (answers.cancel as { booking: Booking }).booking } });
    expect(result.current.confirmed).toBeNull();
    expect(window.sessionStorage.getItem('agendamento:navalha')).toBeNull();
  });

  it('sem conseguir consultar o código guardado, não abre a página como se nada tivesse sido enviado', async () => {
    window.sessionStorage.setItem('agendamento:navalha', CODE);
    fakeDatabase({ page_booking: 'offline' });
    const { result } = renderHook(() => useBookingFlowViewModel({ slug: 'navalha', serviceId: null }));
    await waitFor(() => expect(result.current.status).toBe('failed'));
    expect(window.sessionStorage.getItem('agendamento:navalha')).toBe(CODE);
  });

  it('voltar enquanto a empresa recarrega não volta duas vezes', async () => {
    const slow = pendingAnswer();
    const { database, result } = await openFlow();
    act(() => result.current.toggleService(CORTE));
    act(() => result.current.advance());
    const entries = window.history.length;
    database.answer('page_company', () => slow.promise);
    act(() => result.current.recoverFrom('service_unavailable'));
    act(() => result.current.goBackTo(0));
    act(() => result.current.toggleService('c0000000-0000-4000-8000-000000000002'));
    await act(async () => slow.finish(answers.company));
    await waitFor(() => expect(window.history.state).toEqual({ step: 0 }));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(window.history.state).toEqual({ step: 0 });
    expect(window.history.length).toBe(entries);
    // O que foi escolhido durante a espera continua
    expect(result.current.choices?.serviceIds).toHaveLength(2);
  });

  it('recarregar no meio volta para a primeira entrada, e "voltar" não avança etapa', async () => {
    window.history.replaceState({ step: 0 }, '', '/navalha');
    window.history.pushState({ step: 1 }, '');
    window.history.pushState({ step: 2 }, '');
    fakeDatabase();
    const go = vi.spyOn(window.history, 'go');
    const { result } = renderHook(() => useBookingFlowViewModel({ slug: 'navalha', serviceId: CORTE }));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(go.mock.calls).toEqual([[-2]]);
    // "Avançar" abre a etapa 2, que já tem serviço; "voltar" retorna à primeira
    act(() => window.history.forward());
    await waitFor(() => expect(result.current.step).toBe(1));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.step).toBe(0));
    expect(window.history.state).toEqual({ step: 0 });
  });

  it('o navegador não restaura a rolagem antiga, que esconderia o aviso ao voltar de etapa', async () => {
    window.history.replaceState(null, '', '/navalha');
    fakeDatabase();
    const { result, unmount } = renderHook(() => useBookingFlowViewModel({ slug: 'navalha', serviceId: null }));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(window.history.scrollRestoration).toBe('manual');
    unmount();
    expect(window.history.scrollRestoration).toBe('auto');
  });

  it('envio recusado não conta como envio anterior', async () => {
    const { database, result, confirm } = await openDetails({ page_book: { ok: false, reason: 'retry' } });
    await confirm();
    act(() => result.current.update({ details: { ...DETAILS, notes: 'Franja' } }));
    database.answer('page_book', 'offline');
    await confirm();
    database.answer('page_book', answers.book_already);
    await confirm();
    expect(result.current.confirmed?.notice).toBe('');
  });

  it('envio de antes de recarregar que grava depois: avisa que vale o que foi enviado antes', async () => {
    window.sessionStorage.setItem('agendamento:navalha', CODE);
    const { result, confirm, codes } = await openDetails({ page_book: answers.book_already });
    await confirm();
    expect(codes()).toEqual([CODE]);
    expect(result.current.confirmed?.notice).toContain('já estava confirmado');
  });

  it('total informado pelo banco deixa de valer quando a empresa recarrega', async () => {
    const barba = 'c0000000-0000-4000-8000-000000000002';
    const { database, result, confirm } = await openDetails({ page_book: { ...answers.book_changed, price: 99, minutes: 60 } });
    database.answer('page_company', 'offline');
    await confirm();
    expect(result.current.bar.main).toBe('R$ 99,00');
    database.answer('page_book', answers.book_service_unavailable);
    database.answer('page_company', companyWith({ services: answers.company.services.filter((service) => service.id !== barba) }));
    await confirm();
    expect(result.current).toMatchObject({ step: 0, bar: { main: 'R$ 48,00' } });
  });

  it('recusa atrasada não desmarca o profissional escolhido depois', async () => {
    const slow = pendingAnswer();
    const { database, result } = await openFlow();
    act(() => result.current.toggleService(CORTE));
    act(() => result.current.advance());
    act(() => result.current.update({ employeeId: BRUNO }));
    database.answer('page_company', () => slow.promise);
    act(() => result.current.recoverFrom('employee_unavailable'));
    act(() => result.current.update({ employeeId: JANAINA }));
    await act(async () => slow.finish(companyWith({ employees: without(BRUNO) })));
    expect(result.current).toMatchObject({ step: 1, notice: null, choices: { employeeId: JANAINA } });
  });

  it('serviço e profissional que saem juntos são avisados', async () => {
    const { database, result, confirm } = await openDetails({ page_book: answers.book_service_unavailable }, { employeeId: BRUNO });
    database.answer('page_company', companyWith({ services: answers.company.services.slice(1), employees: without(BRUNO) }));
    await confirm();
    expect(result.current.notice?.text).toBe('Um dos serviços não está mais disponível. Confira sua escolha. Depois, escolha de novo o profissional.');
  });

  it('preenchimento automático não perde campo, e tira o aviso da tela', async () => {
    const { result, confirm } = await openDetails({ page_book: 'offline' });
    await confirm();
    expect(result.current.notice).not.toBeNull();
    act(() => {
      result.current.updateDetails({ name: 'Bia Souza' });
      result.current.updateDetails({ email: 'bia@teste.local' });
    });
    expect(result.current.notice).toBeNull();
    expect(result.current.choices?.details).toEqual({ ...DETAILS, name: 'Bia Souza', email: 'bia@teste.local' });
  });

  it('durante o envio os dados não mudam', async () => {
    const slow = pendingAnswer();
    const { result } = await openDetails({ page_book: () => slow.promise });
    act(() => result.current.advance());
    act(() => result.current.updateDetails({ name: 'Outra' }));
    expect(typed(result.current)).toBe('Ana Lima');
    await act(async () => slow.finish(answers.book));
  });

  it('sobe ao topo ao abrir, trocar de etapa e confirmar', async () => {
    const scroll = vi.mocked(window.scrollTo);
    const { result, confirm } = await openDetails();
    expect(scroll).toHaveBeenCalledTimes(3);
    await confirm();
    expect(result.current.confirmed).not.toBeNull();
    expect(scroll).toHaveBeenCalledTimes(4);
    expect(scroll).toHaveBeenLastCalledWith(0, 0);
  });

  it('serviço sai e o dono desliga a escolha do profissional: cita só o serviço', async () => {
    const { database, result, confirm } = await openDetails({ page_book: answers.book_service_unavailable }, { employeeId: BRUNO });
    database.answer('page_company', companyWith({ services: answers.company.services.slice(1), rules: { choose_employee: false } }));
    await confirm();
    expect(result.current.notice?.text).toBe('Um dos serviços não está mais disponível. Confira sua escolha.');
  });

  it('reabrir os dados depois de um erro não leva o foco ao campo antigo', async () => {
    const { result, confirm } = await openDetails({}, { details: { ...DETAILS, name: '' } });
    await confirm();
    expect(result.current.errorFocus).toEqual({ field: 'name' });
    act(() => result.current.goBackTo(1));
    expect(result.current.errorFocus).toBeNull();
  });
});

describe('regras do fluxo', () => {
  const choices: Choices = { serviceIds: [CORTE], ...FILLED, employeeId: BRUNO };
  const { booking } = answers.booking;

  it('compara cada escolha com o que foi gravado', () => {
    const page = answers.company;
    expect(isSameBooking(booking, choices, page)).toBe(true);
    const different: Partial<Booking>[] = [
      { date: '2030-01-09' }, { start: '10:30' }, { payment_method: 'cash' }, { employee: 'Caio' },
      { services: [{ name: 'Barba', minutes: 30, price: 38 }] },
    ];
    expect(different.map((change) => isSameBooking({ ...booking, ...change }, choices, page))).toEqual(different.map(() => false));
    // Sem preferência, qualquer profissional serve
    expect(isSameBooking({ ...booking, employee: 'Caio' }, { ...choices, employeeId: null }, page)).toBe(true);
  });

  it('ajusta as escolhas ao que a empresa oferece agora, sem perder o que foi digitado', () => {
    expect(reconcile(choices, answers.company)).toEqual(choices);
    expect(reconcile(choices, companyWith({ employees: without(BRUNO) }))).toEqual({ ...choices, employeeId: null });
    expect(reconcile({ ...choices, employeeId: JANAINA }, companyWith({ rules: { payment_methods: ['cash'] } }))).toEqual({
      ...choices, employeeId: JANAINA, details: { ...DETAILS, payment: null },
    });
    expect(reconcile(choices, companyWith({ services: [] }))).toMatchObject({ serviceIds: [], date: null, time: null, details: DETAILS });
  });
});
