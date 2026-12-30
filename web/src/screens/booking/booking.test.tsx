import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { answers, BRUNO, companyWith, CORTE, fakeDatabase, JANAINA, pendingAnswer } from '~/testing/fakeDatabase';
import { fillDetails, goToDetails, goToSchedule, heading, mainButton, openPage, summaryText } from '~/testing/steps';

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const storedCode = () => window.sessionStorage.getItem('agendamento:navalha');
const alertText = async (text: string | RegExp) => within(await screen.findByRole('alert')).findByText(text);

async function readyToConfirm(initial: Parameters<typeof fakeDatabase>[0] = {}) {
  const database = fakeDatabase(initial);
  const { user } = openPage('/navalha');
  await goToDetails(user);
  await fillDetails(user);
  return { database, user, confirm: () => user.click(mainButton('Confirmar')) };
}

describe('abrir a página', () => {
  it('TDD-01: endereço errado ou página desligada mostra só a mensagem', async () => {
    fakeDatabase({ page_company: answers.company_not_found });
    openPage('/nao-existe');
    await heading('Página não encontrada');
    expect(document.body.textContent).toBe('Página não encontradaConfira o endereço com o estabelecimento.');
  });

  it('TDD-01: endereço que não é da página nem pergunta ao banco', async () => {
    const database = fakeDatabase();
    openPage('/navalha/outra/coisa');
    await heading('Página não encontrada');
    expect(database.calls).toEqual([]);
  });

  it('sem internet oferece tentar novamente e depois abre', async () => {
    const database = fakeDatabase({ page_company: 'offline' });
    const { user } = openPage('/navalha');
    await heading('Não foi possível abrir a página.');
    database.answer('page_company', answers.company);
    await user.click(button('Tentar novamente'));
    expect(await heading('Navalha')).toBeTruthy();
  });

  it('mostra a empresa com iniciais no lugar do logo e os links do dono', async () => {
    fakeDatabase();
    openPage('/navalha');
    const banner = (await heading('Navalha')).closest('header');
    expect(banner?.querySelector('.logo')?.textContent).toBe('N');
    expect(within(banner as HTMLElement).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Rua das Flores, 120', 'https://www.google.com/maps/search/?api=1&query=Rua%20das%20Flores%2C%20120%2C%20S%C3%A3o%20Paulo%2C%20SP'],
      ['(11) 3333-4444', 'tel:+551133334444'],
      ['contato@teste.local', 'mailto:contato@teste.local'],
      ['Instagram', 'https://www.instagram.com/navalha'],
    ]);
  });

  it('sem serviços mostra o contato e não oferece as etapas', async () => {
    fakeDatabase({ page_company: companyWith({ services: [] }) });
    openPage('/navalha');
    await heading('Ainda não há serviços para marcar por aqui.');
    expect(screen.getByRole('link', { name: 'Ligar para (11) 3333-4444' }).getAttribute('href')).toBe('tel:+551133334444');
    expect(screen.queryByRole('list', { name: 'Etapas' })).toBeNull();
  });

  it('TDD-21: link de serviço já vem marcado, com a categoria aberta', async () => {
    fakeDatabase();
    openPage('/navalha?service=c0000000-0000-4000-8000-000000000002');
    await heading('Escolha os serviços');
    expect(button(/^Outros/).getAttribute('aria-expanded')).toBe('true');
    expect(button(/^Barba/).getAttribute('aria-pressed')).toBe('true');
    expect(mainButton('Escolher horário').disabled).toBe(false);
  });

  it('TDD-21: link de serviço indisponível é ignorado sem aviso', async () => {
    fakeDatabase();
    openPage('/navalha?service=c0000000-0000-4000-8000-000000000004');
    await heading('Escolha os serviços');
    expect(screen.queryAllByRole('button', { pressed: true })).toEqual([]);
    expect(screen.getByRole('alert').textContent).toBe('');
  });
});

describe('serviços', () => {
  it('TDD-17: uma categoria aberta por vez, com a contagem visível mesmo fechada', async () => {
    fakeDatabase();
    const { user } = openPage('/navalha');
    await heading('Escolha os serviços');
    expect(button(/^Cabelo/).getAttribute('aria-expanded')).toBe('true');
    await user.click(button(/^Corte/));
    await user.click(button(/^Outros/));
    expect(button(/^Cabelo/).getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: /^Corte/ })).toBeNull();
    expect(button(/^Cabelo/).textContent).toContain('1 escolhido');
    expect(button(/^Outros/).textContent).toContain('2 serviços');
    expect(mainButton('Escolher horário').disabled).toBe(false);
  });

  it('TDD-16: serviço que ninguém faz junto fica desativado, com o motivo', async () => {
    fakeDatabase();
    const { user } = openPage('/navalha');
    await heading('Escolha os serviços');
    await user.click(button(/^Outros/));
    expect(button(/^Coloração/).disabled).toBe(false);
    await user.click(button(/^Barba/));
    expect(button(/^Coloração/).disabled).toBe(true);
    expect(button(/^Coloração/).textContent).toContain('Nenhum profissional faz junto com o que você escolheu. Marque separado.');
    await user.click(button(/^Barba/));
    expect(button(/^Coloração/).disabled).toBe(false);
  });

  it('limite de 20 serviços, o mesmo do banco', async () => {
    const services = Array.from({ length: 21 }, (_, i) => ({ ...answers.company.services[0], id: `s${i}`, name: `Item ${i}.` }));
    fakeDatabase({ page_company: companyWith({ services, employees: [{ id: BRUNO, name: 'Bruno', services: services.map((s) => s.id) }] }) });
    const { user } = openPage('/navalha');
    await heading('Escolha os serviços');
    for (let i = 0; i < 20; i += 1) await user.click(button(new RegExp(`^Item ${i}\\.`)));
    expect(button(/^Item 20\./).disabled).toBe(true);
    expect(button(/^Item 20\./).textContent).toContain('O limite é de 20 serviços');
  });
});

describe('profissional e horário', () => {
  it('TDD-26: abre no primeiro dia livre, com os horários divididos por período', async () => {
    const days = answers.slots.days.slice(2);
    fakeDatabase({ page_slots: { ok: true, days } });
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    expect(button('quarta-feira, 9 de janeiro').getAttribute('aria-pressed')).toBe('true');
    expect(button('terça-feira, 8 de janeiro, sem horários').disabled).toBe(true);
    expect(within(screen.getByRole('group', { name: 'Manhã' })).getByText('11:30')).toBeTruthy();
    expect(within(screen.getByRole('group', { name: 'Tarde' })).getByText('13:00')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Noite' })).toBeNull();
  });

  it('TDD-26: mês sem horários abre no próximo dia livre', async () => {
    const database = fakeDatabase({
      page_slots: (p: Record<string, unknown>) =>
        p.p_from === '2030-02-01' ? { ok: true, days: [{ date: '2030-02-05', times: ['09:00'] }] } : { ok: true, days: [] },
    });
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    expect(screen.getByText('Fevereiro de 2030')).toBeTruthy();
    expect(button('terça-feira, 5 de fevereiro').getAttribute('aria-pressed')).toBe('true');
    expect(database.callsTo('page_slots').map((p) => [p.p_from, p.p_days])).toEqual([['2030-01-07', 28], ['2030-02-01', 28]]);
  });

  it('TDD-26: agenda inteira sem horários mostra o contato e as saídas', async () => {
    const database = fakeDatabase({ page_slots: answers.slots_none });
    const { user } = openPage('/navalha');
    await goToSchedule(user, [/^Corte/, /^Barba/]);
    expect(await heading('Sem horários livres nos próximos 60 dias.')).toBeTruthy();
    expect(screen.getByText('Marcar os serviços separados pode ajudar.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ligar para (11) 3333-4444' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver com qualquer profissional' })).toBeNull();
    // Janeiro, fevereiro e março: a agenda vai até 08/03
    expect(database.callsTo('page_slots')).toHaveLength(3);
    await user.click(button('Bruno'));
    await user.click(await screen.findByRole('button', { name: 'Ver com qualquer profissional' }));
    expect(button('Sem preferência').getAttribute('aria-pressed')).toBe('true');
  });

  it('TDD-20: a pergunta "Com quem?" só aparece com a opção ligada e mais de um profissional', async () => {
    const cases: [string, unknown, boolean][] = [
      ['ligada', answers.company, true],
      ['desligada', companyWith({ rules: { choose_employee: false }, employees: answers.company.employees.map(({ services }) => ({ services })) }), false],
      ['um só', companyWith({ employees: answers.company.employees.slice(0, 1) }), false],
    ];
    for (const [name, company, isAsked] of cases) {
      const database = fakeDatabase({ page_company: company });
      const { user, unmount } = openPage('/navalha');
      await goToSchedule(user);
      expect([name, screen.queryByRole('group', { name: 'Com quem?' }) !== null]).toEqual([name, isAsked]);
      expect(await heading(isAsked ? 'Com quem e quando?' : 'Quando fica bom?')).toBeTruthy();
      expect(database.callsTo('page_slots')[0].p_employee_id).toBeNull();
      unmount();
    }
  });

  it('TDD-16: profissional que não faz algum serviço não é opção, e a página diz o motivo', async () => {
    fakeDatabase();
    const { user } = openPage('/navalha');
    await goToSchedule(user, [/^Corte/, /^Barba/]);
    const options = within(screen.getByRole('group', { name: 'Com quem?' })).getAllByRole('button');
    expect(options.map((option) => option.textContent)).toEqual(['?Sem preferência', 'BBruno', 'CCaio']);
    expect(screen.getByText('Janaina não faz barba.')).toBeTruthy();
  });

  it('trocar o profissional mantém o dia e a hora se estiverem livres com ele', async () => {
    const database = fakeDatabase({
      page_slots: (p: Record<string, unknown>) =>
        p.p_employee_id === JANAINA ? { ok: true, days: [{ date: '2030-01-08', times: ['09:00'] }] } : answers.slots,
    });
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    await user.click(button('terça-feira, 8 de janeiro'));
    await user.click(button('10:00'));
    await user.click(button('Bruno'));
    await waitFor(() => expect(button('10:00').getAttribute('aria-pressed')).toBe('true'));
    expect(database.callsTo('page_slots')[1].p_employee_id).toBe(BRUNO);
    await user.click(button('Janaina'));
    await alertText('10:00 não está livre com Janaina. Escolha outro horário.');
    expect(button('terça-feira, 8 de janeiro').getAttribute('aria-pressed')).toBe('true');
    expect(mainButton('Continuar').disabled).toBe(true);
  });

  it('TDD-27: resposta atrasada de outra escolha é descartada', async () => {
    const slow = pendingAnswer();
    fakeDatabase({
      page_slots: (p: Record<string, unknown>) => {
        if (p.p_employee_id === BRUNO) return slow.promise;
        if (p.p_employee_id === JANAINA) return { ok: true, days: [{ date: '2030-01-08', times: ['09:00'] }] };
        return answers.slots;
      },
    });
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    await user.click(button('Bruno'));
    await user.click(button('Janaina'));
    await screen.findByRole('button', { name: '09:00' });
    slow.finish({ ok: true, days: [{ date: '2030-01-08', times: ['17:00'] }] });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('button', { name: '17:00' })).toBeNull();
    expect(button('09:00')).toBeTruthy();
  });

  it('TDD-27: recusa atrasada de outra escolha também é descartada', async () => {
    const slow = pendingAnswer();
    const database = fakeDatabase({
      page_slots: (p: Record<string, unknown>) => (p.p_employee_id === BRUNO ? slow.promise : answers.slots),
    });
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    await user.click(button('Bruno'));
    await user.click(button('Janaina'));
    await screen.findByRole('button', { name: '15:30' });
    slow.finish(answers.slots_employee_unavailable);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(button('Janaina').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('');
    expect(database.callsTo('page_company')).toHaveLength(1);
  });

  it('TDD-12: as setas param no mês atual e no fim da agenda aberta', async () => {
    fakeDatabase({ page_company: companyWith({ rules: { window_days: 30 } }) });
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    expect(screen.getByText('Janeiro e fevereiro')).toBeTruthy();
    expect(button('Mês anterior').disabled).toBe(true);
    await user.click(button('Próximo mês'));
    expect(await screen.findByText('Fevereiro de 2030')).toBeTruthy();
    expect(button('Próximo mês').disabled).toBe(true);
    await waitFor(() => expect(button('Mês anterior').disabled).toBe(false));
  });

  it('guarda o mês por 1 minuto e atualiza ao voltar para a aba depois disso', async () => {
    const database = fakeDatabase();
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    await user.click(button('terça-feira, 8 de janeiro'));
    await user.click(button('10:00'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(database.callsTo('page_slots')).toHaveLength(1);
    vi.setSystemTime(new Date('2030-01-07T17:22:00Z'));
    database.answer('page_slots', { ok: true, days: [{ date: '2030-01-08', times: ['09:00'] }] });
    document.dispatchEvent(new Event('visibilitychange'));
    await alertText('Esse horário acabou de ser ocupado. Escolha outro.');
    expect(database.callsTo('page_slots')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: '10:00' })).toBeNull();
  });

  it('falha ao ver os horários oferece tentar novamente', async () => {
    const database = fakeDatabase({ page_slots: 'offline' });
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    expect(await screen.findByText('Não foi possível ver os horários.')).toBeTruthy();
    database.answer('page_slots', answers.slots);
    await user.click(button('Tentar novamente'));
    expect(await screen.findByRole('button', { name: '15:30' })).toBeTruthy();
  });

  it('serviço ou profissional que saiu do ar durante a escolha volta para a etapa certa', async () => {
    const database = fakeDatabase();
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    database.answer('page_slots', (p: Record<string, unknown>) => (p.p_employee_id ? answers.slots_employee_unavailable : answers.slots));
    await user.click(button('Bruno'));
    await alertText('Esse profissional não está mais disponível. Escolha outro.');
    expect(button('Sem preferência').getAttribute('aria-pressed')).toBe('true');
    expect(await screen.findByRole('button', { name: '15:30' })).toBeTruthy();
    database.answer('page_slots', answers.slots_service_unavailable);
    database.answer('page_company', companyWith({ services: answers.company.services.slice(1) }));
    await user.click(button('Caio'));
    await heading('Escolha os serviços');
    await alertText('Um dos serviços não está mais disponível. Confira sua escolha.');
    expect(screen.queryByRole('button', { name: /^Corte/ })).toBeNull();
  });
});

describe('dados e pagamento', () => {
  it('TDD-12: pede só os campos que o dono escolheu, sem preços e sem nomes', async () => {
    fakeDatabase({ page_company: answers.company_closed_options });
    const { user } = openPage('/navalha');
    await heading('Escolha os serviços');
    expect(document.body.textContent).not.toContain('R$');
    await goToSchedule(user);
    expect(screen.getAllByText('30 min').length).toBeGreaterThan(0);
    await user.click(button('15:30'));
    await user.click(mainButton('Continuar'));
    await screen.findByLabelText('Nome');
    expect(screen.getAllByRole('textbox').map((field) => field.getAttribute('name'))).toEqual(['name', 'phone', 'birth_date', 'answer']);
    expect(screen.getByLabelText('Máquina ou tesoura?')).toBeTruthy();
    await user.click(mainButton('Confirmar'));
    expect(screen.getByText('Informe uma data válida.')).toBeTruthy();
    expect(screen.getByText('Preencha este campo.')).toBeTruthy();
  });

  it('TDD-18: só as formas aceitas; sem nenhuma, a pergunta não aparece', async () => {
    fakeDatabase();
    const first = openPage('/navalha');
    await goToDetails(first.user);
    const options = within(screen.getByRole('group', { name: 'Como vai pagar no dia?' })).getAllByRole('button');
    expect(options.map((option) => option.textContent)).toEqual(['Pix', 'Cartão de crédito', 'Dinheiro']);
    first.unmount();

    const database = fakeDatabase({ page_company: companyWith({ rules: { payment_methods: [] } }) });
    const second = openPage('/navalha');
    await goToDetails(second.user);
    expect(await heading('Seus dados')).toBeTruthy();
    expect(screen.queryByText('Como vai pagar no dia?')).toBeNull();
    await second.user.type(screen.getByLabelText('Nome'), 'Ana Lima');
    await second.user.type(screen.getByLabelText('Celular'), '1133334444');
    await second.user.click(mainButton('Confirmar'));
    await heading('Tudo certo, Ana!');
    expect(database.callsTo('page_book')[0]).toMatchObject({ p_payment_method: null, p_phone: '(11) 3333-4444' });
  });

  it('campo vazio não é enviado: mostra os erros e leva o foco ao primeiro', async () => {
    const database = fakeDatabase();
    const { user } = openPage('/navalha');
    await goToDetails(user);
    await user.click(mainButton('Confirmar'));
    expect(document.activeElement).toBe(screen.getByLabelText('Nome'));
    expect(screen.getByText('Informe seu nome.')).toBeTruthy();
    expect(screen.getByText('Informe o celular com DDD.')).toBeTruthy();
    expect(screen.getByText('Escolha como vai pagar.')).toBeTruthy();
    await user.type(screen.getByLabelText('Nome'), 'Ana');
    expect(screen.queryByText('Informe seu nome.')).toBeNull();
    expect(database.callsTo('page_book')).toEqual([]);
  });

  it('TDD-28: marcar já fora do prazo de cancelamento avisa antes', async () => {
    fakeDatabase();
    const first = openPage('/navalha');
    await goToDetails(first.user);
    expect(screen.getByText('Dá para cancelar até terça-feira, 8 de janeiro, às 08:00.')).toBeTruthy();
    first.unmount();
    const second = openPage('/navalha');
    // Hoje às 16:00, com prazo de 2 horas e agora 14:20
    await goToDetails(second.user, 'segunda-feira, 7 de janeiro', '16:00');
    expect(screen.getByText('Depois de confirmar, não dá para cancelar pela página.')).toBeTruthy();
  });
});

describe('navegação', () => {
  it('TDD-15: três etapas na ordem, e voltar mantém o que foi digitado', async () => {
    fakeDatabase();
    const { user } = openPage('/navalha');
    await goToDetails(user);
    const names = () => within(screen.getByRole('list', { name: 'Etapas' })).getAllByRole('listitem');
    expect(names().map((item) => item.textContent)).toEqual(['1. Serviços', '2. Profissional e horário', '3. Dados e pagamento']);
    expect(names()[2].getAttribute('aria-current')).toBe('step');
    await user.type(screen.getByLabelText('Nome'), 'Ana Lima');
    await user.click(button('Voltar'));
    await heading('Com quem e quando?');
    await waitFor(() => expect(button('10:00').getAttribute('aria-pressed')).toBe('true'));
    await user.click(mainButton('Continuar'));
    expect((await screen.findByLabelText<HTMLInputElement>('Nome')).value).toBe('Ana Lima');
    await user.click(button(/Serviços$/));
    await heading('Escolha os serviços');
    expect(button(/^Corte/).getAttribute('aria-pressed')).toBe('true');
  });

  it('TDD-25: "voltar" do navegador volta uma etapa por vez, sem perder os dados', async () => {
    fakeDatabase();
    const { user } = openPage('/navalha');
    await goToDetails(user);
    await user.type(screen.getByLabelText('Nome'), 'Ana Lima');
    window.history.back();
    await heading('Com quem e quando?');
    window.history.back();
    await heading('Escolha os serviços');
    window.history.go(2);
    expect((await screen.findByLabelText<HTMLInputElement>('Nome')).value).toBe('Ana Lima');
  });

  it('mudar os serviços limpa a data e a hora, e troca o profissional que não faz todos', async () => {
    fakeDatabase();
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    await user.click(button('Janaina'));
    await user.click(await screen.findByRole('button', { name: '15:30' }));
    await user.click(button(/Serviços$/));
    await user.click(await screen.findByRole('button', { name: /^Outros/ }));
    await user.click(button(/^Barba/));
    await user.click(mainButton('Escolher horário'));
    await alertText('Janaina não faz barba. Escolha de novo com quem.');
    expect(button('Sem preferência').getAttribute('aria-pressed')).toBe('true');
    expect(summaryText()).not.toContain('Data e hora');
    expect(mainButton('Continuar').disabled).toBe(true);
  });

  it('TDD-07: ao mudar de etapa o foco vai para o título, e o fluxo funciona só com teclado', async () => {
    const database = fakeDatabase();
    const { user } = openPage('/navalha');
    await heading('Escolha os serviços');
    const press = async (target: () => HTMLElement) => {
      for (let i = 0; i < 80 && document.activeElement !== target(); i += 1) await user.tab();
      expect(document.activeElement).toBe(target());
      await user.keyboard('{Enter}');
    };
    await press(() => button(/^Corte/));
    await press(() => mainButton('Escolher horário'));
    expect(document.activeElement).toBe(await heading('Com quem e quando?'));
    await screen.findByRole('button', { name: '15:30' });
    expect(screen.getByText('Segunda-feira, 7 de janeiro').closest('[aria-live]')?.getAttribute('aria-live')).toBe('polite');
    await press(() => button('15:30'));
    await press(() => mainButton('Continuar'));
    expect(document.activeElement).toBe(await heading('Dados e pagamento'));
    expect(screen.getByText('Seus dados vão só para este estabelecimento, para cuidar do seu agendamento.')).toBeTruthy();
    await user.tab();
    await user.keyboard('Ana Lima');
    await user.tab();
    await user.keyboard('11955550142{Enter}');
    expect(database.callsTo('page_book')).toEqual([]);
    await press(() => button('Dinheiro'));
    await press(() => mainButton('Confirmar'));
    expect(document.activeElement).toBe(await heading('Tudo certo, Ana!'));
  });
});

describe('confirmar', () => {
  it('TDD-02: envia o esperado e confirma, com o link no endereço do navegador', async () => {
    const { database, confirm } = await readyToConfirm();
    await confirm();
    await heading('Tudo certo, Ana!');
    const [sent] = database.callsTo('page_book');
    expect(sent).toEqual({
      p_slug: 'navalha', p_code: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/), p_service_ids: [CORTE], p_employee_id: null,
      p_date: '2030-01-08', p_start: '10:00', p_name: 'Ana Lima', p_phone: '(11) 95555-0142', p_email: null, p_birth_date: null,
      p_notes: null, p_answer: null, p_payment_method: 'pix', p_price: 48, p_minutes: 30,
    });
    expect(window.location.href).toBe(`http://localhost/navalha/agendamento#${String(sent.p_code)}`);
    expect(screen.getByLabelText<HTMLInputElement>('Link do agendamento').value).toBe(window.location.href);
    expect(document.body.textContent).toContain('Terça-feira, 8 de janeiro, às 10:00');
    expect(document.body.textContent).toContain('Pix, no estabelecimento');
    expect(storedCode()).toBeNull();
  });

  it('TDD-05: dois toques geram um envio, e tentar de novo usa o mesmo código', async () => {
    const slow = pendingAnswer();
    const { database, user, confirm } = await readyToConfirm({ page_book: () => slow.promise });
    await user.dblClick(mainButton('Confirmar'));
    expect(mainButton('Confirmando...').getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByLabelText<HTMLInputElement>('Nome').readOnly).toBe(true);
    expect(database.callsTo('page_book')).toHaveLength(1);
    slow.finish('offline');
    await alertText('Sem resposta. Verifique a internet e tente de novo. Você não será marcado duas vezes.');
    expect(screen.getByLabelText<HTMLInputElement>('Nome').value).toBe('Ana Lima');
    // O aviso fica no topo da etapa: a página rola até ele
    expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(screen.getByRole('alert'));
    database.answer('page_book', answers.book_already);
    await confirm();
    await heading('Tudo certo, Ana!');
    const codes = database.callsTo('page_book').map((sent) => sent.p_code);
    expect(codes).toEqual([codes[0], codes[0]]);
    expect(screen.queryByText(/já estava confirmado/)).toBeNull();
  });

  it('TDD-24: recarregar depois de um envio sem resposta encontra o agendamento gravado', async () => {
    const { database, confirm } = await readyToConfirm({ page_book: 'offline' });
    await confirm();
    await alertText(/^Sem resposta/);
    const code = storedCode();
    expect(code).toHaveLength(43);
    expect(JSON.stringify({ ...window.sessionStorage })).not.toMatch(/Ana|9555/);
    database.answer('page_booking', answers.booking);
    cleanup();
    openPage('/navalha');
    await heading('Tudo certo!');
    expect(database.callsTo('page_booking')).toEqual([{ p_code: code }]);
    expect(window.location.hash).toBe(`#${code}`);
    expect(storedCode()).toBeNull();
  });

  it('TDD-24: se não gravou, a página abre normal e o próximo envio usa o mesmo código', async () => {
    window.sessionStorage.setItem('agendamento:navalha', 'z'.repeat(43));
    const { database, confirm } = await readyToConfirm();
    await confirm();
    await heading('Tudo certo, Ana!');
    expect(database.callsTo('page_book')[0].p_code).toBe('z'.repeat(43));
  });

  it('TDD-23: já gravado com outra escolha mostra o que está gravado e avisa', async () => {
    const other = { ...answers.book_already, booking: { ...answers.book_already.booking, start: '11:00' } };
    const { confirm } = await readyToConfirm({ page_book: other });
    await confirm();
    await heading('Tudo certo, Ana!');
    expect(screen.getByRole('alert').textContent).toBe('Este agendamento já estava confirmado com o que você enviou antes. Para trocar, cancele e marque de novo.');
    expect(document.body.textContent).toContain('Terça-feira, 8 de janeiro, às 11:00');
  });

  it('TDD-03: horário tomado volta aos horários atualizados, com os dados preenchidos', async () => {
    const { database, user, confirm } = await readyToConfirm({ page_book: answers.book_slot_taken });
    database.answer('page_slots', { ok: true, days: [{ date: '2030-01-08', times: ['09:00', '11:00'] }] });
    await confirm();
    await heading('Com quem e quando?');
    await alertText('Esse horário acabou de ser ocupado. Escolha outro.');
    await screen.findByRole('button', { name: '11:00' });
    expect(screen.queryByRole('button', { name: '10:00' })).toBeNull();
    await user.click(button('11:00'));
    await user.click(mainButton('Continuar'));
    expect((await screen.findByLabelText<HTMLInputElement>('Nome')).value).toBe('Ana Lima');
    expect(button('Pix').getAttribute('aria-pressed')).toBe('true');
  });

  it('TDD-03: o aviso continua mesmo se o dia inteiro foi ocupado', async () => {
    const { database, confirm } = await readyToConfirm({ page_book: answers.book_slot_taken });
    database.answer('page_slots', { ok: true, days: [{ date: '2030-01-10', times: ['09:00'] }] });
    await confirm();
    await waitFor(() => expect(button('quinta-feira, 10 de janeiro').getAttribute('aria-pressed')).toBe('true'));
    expect(screen.getByRole('alert').textContent).toBe('Esse horário acabou de ser ocupado. Escolha outro.');
  });

  it('TDD-04: preço mudou, mostra o novo e pede nova confirmação', async () => {
    const services = answers.company.services.map((service) => (service.id === CORTE ? { ...service, price: 52 } : service));
    const { database, confirm } = await readyToConfirm({ page_book: { ...answers.book_changed, price: 52 } });
    database.answer('page_company', companyWith({ services }));
    await confirm();
    await alertText('O valor mudou de R$ 48,00 para R$ 52,00. Confirme de novo.');
    expect(summaryText()).toContain('R$ 52,00');
    database.answer('page_book', answers.book);
    await confirm();
    await heading('Tudo certo, Ana!');
    expect(database.callsTo('page_book').map((sent) => sent.p_price)).toEqual([48, 52]);
  });

  it('TDD-04: sem conseguir recarregar, vale o preço que veio na recusa', async () => {
    const { database, confirm } = await readyToConfirm({ page_book: { ...answers.book_changed, price: 52, minutes: 45 } });
    database.answer('page_company', 'offline');
    await confirm();
    await alertText('O valor mudou de R$ 48,00 para R$ 52,00. A duração mudou de 30 min para 45 min. Confirme de novo.');
    await confirm();
    expect(database.callsTo('page_book')[1]).toMatchObject({ p_price: 52, p_minutes: 45 });
  });

  it('TDD-23: cada recusa leva à tela certa, sem perder os dados', async () => {
    const cases: { answer: unknown; title: string; text: string }[] = [
      { answer: answers.book_service_unavailable, title: 'Escolha os serviços', text: 'Um dos serviços não está mais disponível. Confira sua escolha.' },
      { answer: answers.book_limit, title: 'Dados e pagamento', text: 'Não foi possível marcar por aqui. Fale com o estabelecimento.' },
      { answer: { ok: false, reason: 'retry' }, title: 'Dados e pagamento', text: 'Algo mudou neste instante. Tente de novo.' },
      { answer: answers.book_invalid, title: 'Dados e pagamento', text: 'Não foi possível marcar. Tente de novo.' },
      { answer: answers.book_fields, title: 'Dados e pagamento', text: 'Confira os campos marcados.' },
    ];
    for (const { answer, title, text } of cases) {
      const { database, confirm, user } = await readyToConfirm({ page_book: answer });
      await confirm();
      await alertText(text);
      expect(await heading(title)).toBeTruthy();
      if (title !== 'Dados e pagamento') {
        await user.click(mainButton('Escolher horário'));
        await user.click(await screen.findByRole('button', { name: '16:00' }));
        await user.click(mainButton('Continuar'));
      }
      expect((await screen.findByLabelText<HTMLInputElement>('Nome')).value).toBe('Ana Lima');
      database.answer('page_book', answers.book);
      await confirm();
      await heading('Tudo certo, Ana!');
      const [before, after] = database.callsTo('page_book').map((sent) => sent.p_code);
      // Só um código recusado como inválido é trocado
      expect([text, before === after]).toEqual([text, answer !== answers.book_invalid]);
      cleanup();
    }
  });

  it('TDD-23: limite mostra o contato, sem dizer o motivo', async () => {
    const { confirm } = await readyToConfirm({ page_book: answers.book_limit });
    await confirm();
    const alert = await screen.findByRole('alert');
    await within(alert).findByRole('link', { name: 'Ligar para (11) 3333-4444' });
    expect(alert.textContent).not.toMatch(/limite|telefone|conexão/i);
  });

  it('TDD-23: profissional indisponível volta à etapa 2 e nunca troca sozinho', async () => {
    const database = fakeDatabase({ page_book: answers.book_employee_unavailable });
    const { user } = openPage('/navalha');
    await goToSchedule(user);
    await user.click(button('Bruno'));
    await user.click(await screen.findByRole('button', { name: '15:30' }));
    await user.click(mainButton('Continuar'));
    await screen.findByLabelText('Nome');
    await fillDetails(user);
    database.answer('page_company', companyWith({ employees: answers.company.employees.slice(1) }));
    await user.click(mainButton('Confirmar'));
    await heading('Com quem e quando?');
    await alertText('Esse profissional não está mais disponível. Escolha outro.');
    expect(screen.queryByRole('button', { name: 'Bruno' })).toBeNull();
    expect(mainButton('Continuar').disabled).toBe(true);
    expect(database.callsTo('page_book')).toHaveLength(1);
  });

  it('TDD-23: o dono passou a pedir um campo: ele aparece marcado', async () => {
    const { database, confirm } = await readyToConfirm({ page_book: { ok: false, reason: 'fields', fields: ['birth_date'] } });
    database.answer('page_company', companyWith({ rules: { birth_date: 'required' } }));
    await confirm();
    const field = await screen.findByLabelText('Data de nascimento');
    expect(screen.getByText('Informe uma data válida.')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(screen.getByLabelText<HTMLInputElement>('Nome').value).toBe('Ana Lima');
  });

  it('TDD-23: página desligada durante o preenchimento', async () => {
    const { confirm } = await readyToConfirm({ page_book: answers.company_not_found });
    await confirm();
    expect(await heading('Página não encontrada')).toBeTruthy();
  });

  it('voltar depois de confirmar começa um agendamento novo, com código novo', async () => {
    const { database, user, confirm } = await readyToConfirm();
    await confirm();
    await heading('Tudo certo, Ana!');
    window.history.back();
    await goToSchedule(user);
    await user.click(button('15:30'));
    await user.click(mainButton('Continuar'));
    expect((await screen.findByLabelText<HTMLInputElement>('Nome')).value).toBe('');
    await fillDetails(user);
    await confirm();
    await heading('Tudo certo, Ana!');
    const [first, second] = database.callsTo('page_book').map((sent) => sent.p_code);
    expect(first).not.toBe(second);
  });

  it('voltar durante o envio não esconde a resposta', async () => {
    const slow = pendingAnswer();
    const { confirm } = await readyToConfirm({ page_book: () => slow.promise });
    await confirm();
    window.history.back();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(mainButton('Confirmando...')).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Nome').value).toBe('Ana Lima');
    slow.finish(answers.book);
    expect(await heading('Tudo certo, Ana!')).toBeTruthy();
    expect(window.location.pathname).toBe('/navalha/agendamento');
  });
});

describe('confirmação', () => {
  it('TDD-30: oferece o Google Agenda e outro calendário', async () => {
    const { user, confirm } = await readyToConfirm();
    await confirm();
    await heading('Tudo certo, Ana!');
    await user.click(button('Adicionar ao calendário'));
    const google = screen.getByRole('link', { name: 'Google Agenda' }).getAttribute('href') ?? '';
    expect(google).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);
    const createUrl = vi.fn(() => 'blob:teste');
    URL.createObjectURL = createUrl;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await user.click(button('Outro calendário'));
    expect(createUrl).toHaveBeenCalledTimes(1);
  });

  it('copia o link; se o navegador recusar, deixa o link selecionado', async () => {
    const { user, confirm } = await readyToConfirm();
    await confirm();
    await heading('Tudo certo, Ana!');
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('bloqueado'));
    await user.click(button('Copiar link'));
    expect(await screen.findByText(/O navegador não deixou copiar/)).toBeTruthy();
    const link = screen.getByLabelText<HTMLInputElement>('Link do agendamento');
    expect([link.selectionStart, link.selectionEnd]).toEqual([0, link.value.length]);
    write.mockResolvedValueOnce();
    await user.click(button('Copiar link'));
    expect(await screen.findByRole('button', { name: 'Link copiado' })).toBeTruthy();
    expect(write).toHaveBeenLastCalledWith(window.location.href);
  });

  it('"Ver meu agendamento" abre a tela do agendamento com o mesmo link', async () => {
    const { database, user, confirm } = await readyToConfirm();
    await confirm();
    await heading('Tudo certo, Ana!');
    database.answer('page_booking', answers.booking);
    await user.click(button('Ver meu agendamento'));
    expect(await heading('Seu agendamento')).toBeTruthy();
    expect(database.callsTo('page_booking')[0].p_code).toBe(window.location.hash.slice(1));
  });
});
