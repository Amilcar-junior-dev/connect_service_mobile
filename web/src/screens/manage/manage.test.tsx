import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { answers, CODE, fakeDatabase, pendingAnswer } from '~/testing/fakeDatabase';
import { heading, openPage } from '~/testing/steps';

const LINK = `/navalha/agendamento#${CODE}`;
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

describe('meu agendamento', () => {
  it('TDD-06: dentro do prazo cancela depois de confirmar', async () => {
    const database = fakeDatabase({ page_booking: answers.booking });
    const { user } = openPage(LINK);
    await heading('Seu agendamento');
    expect(screen.getByText('Dá para cancelar até terça-feira, 8 de janeiro, às 08:00.')).toBeTruthy();
    await user.click(button('Cancelar agendamento'));
    expect(document.activeElement).toBe(await heading('Cancelar este agendamento?'));
    await user.click(button('Manter'));
    expect(document.activeElement).toBe(button('Cancelar agendamento'));
    expect(database.callsTo('page_cancel')).toEqual([]);
    await user.click(button('Cancelar agendamento'));
    await user.click(button('Sim, cancelar'));
    const title = await heading('Agendamento cancelado');
    expect(document.activeElement).toBe(title);
    expect(database.callsTo('page_cancel')).toEqual([{ p_code: CODE }]);
    expect(screen.getByRole('link', { name: 'Marcar outro horário' }).getAttribute('href')).toBe('/navalha');
  });

  it('TDD-06: fora do prazo não há botão de cancelar, e aparece o contato', async () => {
    fakeDatabase({ page_booking: answers.booking_after_deadline });
    openPage(LINK);
    expect(await screen.findByText('O prazo para cancelar pela página terminou.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancelar agendamento' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ligar para (11) 3333-4444' })).toBeTruthy();
  });

  it('TDD-32: o prazo acaba com a tela aberta: o banco recusa e a tela muda', async () => {
    fakeDatabase({ page_booking: answers.booking, page_cancel: answers.cancel_too_late });
    const { user } = openPage(LINK);
    await heading('Seu agendamento');
    await user.click(button('Cancelar agendamento'));
    await user.click(button('Sim, cancelar'));
    expect(await screen.findByText('O prazo para cancelar pela página terminou.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sim, cancelar' })).toBeNull();
  });

  it('TDD-32: já passou, inclusive se passar com a tela aberta', async () => {
    const database = fakeDatabase({ page_booking: answers.booking_past });
    const first = openPage(LINK);
    await heading('Este agendamento já passou');
    expect(screen.getByRole('link', { name: 'Marcar outro horário' })).toBeTruthy();
    first.unmount();
    database.answer('page_booking', answers.booking);
    database.answer('page_cancel', answers.cancel_closed);
    const { user } = openPage(LINK);
    await heading('Seu agendamento');
    await user.click(button('Cancelar agendamento'));
    await user.click(button('Sim, cancelar'));
    expect(await heading('Este agendamento já passou')).toBeTruthy();
  });

  it('TDD-32: fora do prazo e sem contato cadastrado só orienta; página desligada não oferece marcar', async () => {
    const without = (booking: typeof answers.booking.booking) => ({
      ok: true, booking: { ...booking, company: { ...booking.company, phone: null, email: null, slug: null } },
    });
    const database = fakeDatabase({ page_booking: without(answers.booking_after_deadline.booking) });
    const first = openPage(LINK);
    expect(await screen.findByText('Fale com o estabelecimento.')).toBeTruthy();
    first.unmount();
    database.answer('page_booking', without(answers.booking_past.booking));
    openPage(LINK);
    await heading('Este agendamento já passou');
    expect(screen.queryByRole('link', { name: 'Marcar outro horário' })).toBeNull();
  });

  it('TDD-32: link errado ou incompleto tem mensagem única', async () => {
    const database = fakeDatabase();
    const first = openPage(LINK);
    await heading('Agendamento não encontrado');
    const text = document.body.textContent;
    first.unmount();
    openPage('/navalha/agendamento#curto');
    await heading('Agendamento não encontrado');
    expect(document.body.textContent).toBe(text);
    expect(database.callsTo('page_booking')).toHaveLength(1);
  });

  it('TDD-32: sem internet ao abrir e ao cancelar, dá para tentar de novo', async () => {
    const database = fakeDatabase({ page_booking: 'offline', page_cancel: 'offline' });
    const { user } = openPage(LINK);
    await heading('Não foi possível abrir o agendamento.');
    database.answer('page_booking', answers.booking);
    await user.click(button('Tentar novamente'));
    await heading('Seu agendamento');
    await user.click(button('Cancelar agendamento'));
    await user.click(button('Sim, cancelar'));
    await within(screen.getByRole('alert')).findByText('Sem resposta. Verifique a internet e tente de novo.');
    database.answer('page_cancel', answers.cancel);
    await user.click(button('Sim, cancelar'));
    expect(await heading('Agendamento cancelado')).toBeTruthy();
  });

  it('dois toques em cancelar geram um pedido', async () => {
    const slow = pendingAnswer();
    const database = fakeDatabase({ page_booking: answers.booking, page_cancel: () => slow.promise });
    const { user } = openPage(LINK);
    await heading('Seu agendamento');
    await user.click(button('Cancelar agendamento'));
    await user.dblClick(button('Sim, cancelar'));
    slow.finish(answers.cancel);
    await heading('Agendamento cancelado');
    expect(database.callsTo('page_cancel')).toHaveLength(1);
  });

  it('pede aos buscadores para não listar a página', async () => {
    fakeDatabase({ page_booking: answers.booking });
    const { unmount } = openPage(LINK);
    await heading('Seu agendamento');
    expect(document.querySelector('meta[name=robots]')?.getAttribute('content')).toBe('noindex, nofollow');
    unmount();
    expect(document.querySelector('meta[name=robots]')).toBeNull();
  });
});
