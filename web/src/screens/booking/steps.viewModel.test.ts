import { useState } from 'react';

import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Page } from '~/models/page.model';
import { answers, BRUNO, companyWith, CORTE, fakeDatabase, pendingAnswer } from '~/testing/fakeDatabase';

import type { ReadyFlow } from './bookingFlow.viewModel';
import { initialChoices, type Choices } from './bookingRules';
import { useConfirmationViewModel } from './confirmation.viewModel';
import { useDetailsStepViewModel } from './detailsStep.viewModel';
import { useScheduleStepViewModel } from './scheduleStep.viewModel';
import { useServicesStepViewModel } from './servicesStep.viewModel';

const CAIO = 'e0000000-0000-4000-8000-000000000003';

/** Abre só o ViewModel da etapa, com um fluxo simples em volta. */
function openStep<T>(useStep: (flow: ReadyFlow) => T, start: { page?: Page; choices?: Partial<Choices>; flow?: Partial<ReadyFlow> } = {}) {
  const page = start.page ?? answers.company;
  const slotsCache = new Map();
  const setNotice = vi.fn();
  const setErrors = vi.fn();
  const { result } = renderHook(() => {
    const [choices, setChoices] = useState<Choices>({ ...initialChoices(page, CORTE), ...start.choices });
    const change = (changes: Partial<Choices>) => setChoices((current) => ({ ...current, ...changes }));
    const flow = {
      page, choices, slug: 'navalha', slotsCache, errors: {}, errorFocus: null, isSending: false,
      update: change, adjust: change,
      updateDetails: (changes: Partial<Choices['details']>) => setChoices((current) => ({ ...current, details: { ...current.details, ...changes } })), setNotice, setErrors, toggleService: vi.fn(), ...start.flow,
    } as unknown as ReadyFlow;
    return { vm: useStep(flow), choices };
  });
  return { result, setNotice, setErrors };
}

const free = (...times: string[]) => ({ ok: true, days: [{ date: '2030-01-08', times }] });

describe('ViewModel do horário', () => {
  it('trocar rápido de profissional mantém a hora se ela estiver livre com o último', async () => {
    const slow = pendingAnswer();
    fakeDatabase({ page_slots: (p: Record<string, unknown>) => (p.p_employee_id === BRUNO ? slow.promise : free('10:00')) });
    const { result, setNotice } = openStep(useScheduleStepViewModel, { choices: { date: '2030-01-08', time: '10:00' } });
    await waitFor(() => expect(result.current.vm.status).toBe('ready'));
    act(() => result.current.vm.chooseEmployee(BRUNO));
    act(() => result.current.vm.chooseEmployee(CAIO));
    await waitFor(() => expect(result.current.vm.status).toBe('ready'));
    expect(result.current.choices).toMatchObject({ employeeId: CAIO, time: '10:00' });
    expect(setNotice).not.toHaveBeenCalled();
  });

  it('trocar rápido de profissional avisa se a hora se perdeu', async () => {
    fakeDatabase({ page_slots: (p: Record<string, unknown>) => (p.p_employee_id ? free('09:00') : free('10:00')) });
    const { result, setNotice } = openStep(useScheduleStepViewModel, { choices: { date: '2030-01-08', time: '10:00' } });
    await waitFor(() => expect(result.current.vm.status).toBe('ready'));
    act(() => result.current.vm.chooseEmployee(BRUNO));
    act(() => result.current.vm.chooseEmployee(CAIO));
    await waitFor(() => expect(setNotice).toHaveBeenCalledWith({ text: '10:00 não está livre com Caio. Escolha outro horário.' }));
    expect(result.current.choices.time).toBeNull();
  });

  it('trocar o dia limpa a hora', async () => {
    fakeDatabase();
    const { result } = openStep(useScheduleStepViewModel, { choices: { date: '2030-01-08', time: '10:00' } });
    await waitFor(() => expect(result.current.vm.status).toBe('ready'));
    act(() => result.current.vm.chooseDate('2030-01-08'));
    expect(result.current.choices.time).toBe('10:00');
    act(() => result.current.vm.chooseDate('2030-01-09'));
    expect(result.current.choices).toMatchObject({ date: '2030-01-09', time: null });
  });

  it('"hoje" vem do banco, não do aparelho', async () => {
    vi.setSystemTime(new Date('2030-03-20T12:00:00Z'));
    const database = fakeDatabase();
    const { result } = openStep(useScheduleStepViewModel);
    await waitFor(() => expect(result.current.vm.status).toBe('ready'));
    expect(result.current.vm.calendar.days.filter((day) => day.isToday).map((day) => day.date)).toEqual(['2030-01-07']);
    expect(database.callsTo('page_slots')[0].p_from).toBe('2030-01-07');
  });

  it('ao voltar para a aba, atualiza o mês que está aberto', async () => {
    const database = fakeDatabase();
    const { result } = openStep(useScheduleStepViewModel);
    await waitFor(() => expect(result.current.vm.status).toBe('ready'));
    act(() => result.current.vm.nextMonth());
    await waitFor(() => expect(result.current.vm.status).toBe('ready'));
    vi.setSystemTime(new Date('2030-01-07T17:25:00Z'));
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await waitFor(() => expect(database.callsTo('page_slots').map((sent) => sent.p_from)).toEqual(['2030-01-07', '2030-02-01', '2030-02-01']));
  });

  it('sem nenhum horário, só sugere separar quando há mais de um serviço', async () => {
    fakeDatabase({ page_slots: answers.slots_none });
    const { result } = openStep(useScheduleStepViewModel, { choices: { employeeId: BRUNO } });
    await waitFor(() => expect(result.current.vm.status).toBe('empty'));
    expect(result.current.vm.empty).toEqual({ text: 'Sem horários livres nos próximos 60 dias.', suggestsSeparate: false, canAskAnyone: true });
  });

  it('informa o horário de Brasília só para quem está em outro fuso', async () => {
    fakeDatabase();
    const local = openStep(useScheduleStepViewModel);
    await waitFor(() => expect(local.result.current.vm.status).toBe('ready'));
    expect(local.result.current.vm.hasOtherTimeZone).toBe(false);
    process.env.TZ = 'Europe/Lisbon';
    try {
      expect(openStep(useScheduleStepViewModel).result.current.vm.hasOtherTimeZone).toBe(true);
    } finally {
      process.env.TZ = 'America/Sao_Paulo';
    }
  });
});

describe('ViewModel dos serviços', () => {
  it('abre a categoria do serviço escolhido e marca o que não combina', () => {
    const { result } = openStep(useServicesStepViewModel, { choices: { serviceIds: ['c0000000-0000-4000-8000-000000000002'] } });
    const [cabelo, outros] = result.current.vm.categories;
    expect([cabelo.isOpen, outros.isOpen, outros.countText]).toEqual([false, true, '1 escolhido']);
    expect(outros.services.map((service) => [service.name, service.isBlocked])).toEqual([['Barba', false], ['Coloração', true]]);
  });
});

describe('ViewModel dos dados', () => {
  it('preenchimento automático muda vários campos de uma vez, sem perder nenhum', () => {
    const { result } = openStep(useDetailsStepViewModel);
    const { fields, payment } = result.current.vm;
    act(() => {
      fields.name.onChange('Ana Lima');
      fields.phone.onChange('11955550142');
      payment.choose('pix');
      fields.email.onChange('ana@teste.local');
    });
    expect(result.current.choices.details).toMatchObject({ name: 'Ana Lima', phone: '(11) 95555-0142', payment: 'pix', email: 'ana@teste.local' });
  });

  it('formata, limpa só o erro do campo e não aceita mudança durante o envio', () => {
    const { result, setErrors } = openStep(useDetailsStepViewModel);
    act(() => result.current.vm.fields.phone.onChange('11955550142'));
    expect(result.current.choices.details.phone).toBe('(11) 95555-0142');
    const clear = setErrors.mock.calls[0][0] as (errors: object) => object;
    expect(clear({ phone: 'x', name: 'y' })).toEqual({ phone: undefined, name: 'y' });
    const locked = openStep(useDetailsStepViewModel, { flow: { isSending: true } });
    act(() => locked.result.current.vm.fields.name.onChange('Ana'));
    act(() => locked.result.current.vm.payment.choose('pix'));
    expect(locked.result.current.choices.details).toMatchObject({ name: '', payment: null });
    expect(locked.result.current.vm.fields.name.isLocked).toBe(true);
  });

  it('no limite exato do prazo, já avisa que não dá para cancelar', () => {
    const page = companyWith({ rules: { cancel_deadline_minutes: 60 } });
    const text = (time: string) => openStep(useDetailsStepViewModel, { page, choices: { date: '2030-01-07', time } }).result.current.vm.cancelText;
    expect(text('15:20')).toBe('Depois de confirmar, não dá para cancelar pela página.');
    expect(text('15:30')).toBe('Dá para cancelar até segunda-feira, 7 de janeiro, às 14:30.');
  });
});

describe('ViewModel da confirmação', () => {
  it('TDD-30: baixa o arquivo do calendário, com o conteúdo do agendamento', async () => {
    let saved: Blob | undefined;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = blob;
      return 'blob:teste';
    }) as typeof URL.createObjectURL;
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
      names.push(`${this.download} ${this.href}`);
    });
    const { result } = renderHook(() => useConfirmationViewModel({ booking: answers.booking.booking, url: 'x', name: ' Ana  Lima', notice: '' }));
    expect(result.current.title).toBe('Tudo certo, Ana!');
    act(() => result.current.downloadCalendar());
    expect(names).toEqual(['agendamento.ics blob:teste']);
    expect(saved?.type).toBe('text/calendar;charset=utf-8');
    expect(saved?.size).toBeGreaterThan(200);
  });
});
