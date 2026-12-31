import React from 'react';

import { AppState } from 'react-native';

import { router } from 'expo-router';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { GlobalModalManager } from '~/components/modals/GlobalModalManager';
import { AgendaSummary } from '~/components/topSheet/AgendaSummary.view';
import { Appointment } from '~/models/appointment.model';
import { Employee } from '~/models/employee.model';
import { appointmentService } from '~/services/appointmentService';
import { employeeService } from '~/services/employeeService';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useAuthStore } from '~/store/useAuthStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useModalStore } from '~/store/useModalStore';
import { booking, bruno, caio } from '~/utils/testing/appointmentFixtures';

import { ExpandableCalendarScreen } from './ExpandableCalendar.view';

const mockCalendar = jest.fn((_props: { markedDates: object }) => null);
jest.mock('react-native-calendars', () => ({
  CalendarProvider: ({ children }: { children: React.ReactNode }) => children,
  ExpandableCalendar: (props: { markedDates: object }) => mockCalendar(props),
  LocaleConfig: { locales: {} },
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('~/contexts/TabBarContext', () => ({ useTabBar: () => ({ tabBarOffset: { value: 0 } }) }));
jest.mock('~/services/appointmentService', () => ({ appointmentService: { fetchAppointments: jest.fn() } }));
jest.mock('~/services/bookingInboxService', () => ({
  bookingInboxService: { fetchInbox: jest.fn(async () => ({ entries: [], seenAt: null })) },
}));
jest.mock('~/services/employeeService', () => ({ employeeService: { fetchEmployees: jest.fn() } }));
jest.mock('~/utils/localDate', () => ({ ...jest.requireActual('~/utils/localDate'), todayIso: () => '2027-01-08' }));

const FRIDAY = '2027-01-08';
const SATURDAY = '2027-01-09';
const MONDAY = '2027-01-11';
const fetchMock = jest.mocked(appointmentService.fetchAppointments);

const make = (client_name: string, appointment_date: string, extra: Partial<Appointment> = {}): Appointment => ({
  ...booking, id: client_name, client_name, appointment_date, ...extra,
});
/** Responde como o banco: só o que está entre as datas pedidas. */
const answer = (list: Appointment[], open: Appointment[] = []) =>
  fetchMock.mockImplementation(async ({ from = '', to = '9999', onlyOpen }) =>
    onlyOpen ? open : list.filter(({ appointment_date: date }) => date >= from && date <= to)
  );
const show = async (date = FRIDAY, team: Employee[] = [bruno, caio]) => {
  jest.mocked(employeeService.fetchEmployees).mockResolvedValue(team);
  useAgendaStore.getState().selectDate(date);
  await render(
    <>
      <AgendaSummary />
      <ExpandableCalendarScreen />
      <GlobalModalManager />
    </>
  );
  await waitFor(() => expect(useAppointmentStore.getState().isLoading).toBe(false));
};
const press = async (label: string | RegExp) => {
  await fireEvent.press(screen.getByLabelText(label));
};
const pressText = async (text: string) => {
  await fireEvent.press(screen.getByText(text));
};
/** Tudo o que a tela mostra ou fala. O refreshControl tem referência circular. */
const everything = () =>
  JSON.stringify(screen.toJSON(), (key, value) => (key === 'refreshControl' ? undefined : value));

beforeEach(() => {
  useAppointmentStore.getState().clearAppointments();
  useEmployeeStore.getState().clearEmployees();
  useAgendaStore.getState().resetAgenda();
  useModalStore.getState().closeModal();
  answer([]);
});

describe('vários dias', () => {
  const week = [make('Ana', FRIDAY), make('Edu', SATURDAY), make('Gil', MONDAY)];

  it('mostra o dia tocado aberto e os seguintes fechados, até domingo', async () => {
    answer(week);
    await show();
    expect(screen.getByText('Ana')).toBeTruthy();
    expect(screen.getByText('Sábado, 9 de janeiro')).toBeTruthy();
    expect(screen.queryByText('Edu')).toBeNull();
    expect(screen.queryByText('Segunda-feira, 11 de janeiro')).toBeNull();

    await press(/^Sábado, 9 de janeiro/);
    expect(screen.getByText('Edu')).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();
  });

  it('dia sem agendamento só aparece se for o tocado', async () => {
    answer([make('Edu', SATURDAY)]);
    await show('2027-01-06');
    expect(screen.getByText('Quarta-feira, 6 de janeiro')).toBeTruthy();
    expect(screen.getByText('Nenhum agendamento neste dia.')).toBeTruthy();
    expect(screen.queryByText('Quinta-feira, 7 de janeiro')).toBeNull();
    expect(screen.getByText('Sábado, 9 de janeiro')).toBeTruthy();
  });

  it('com filtro, dia sem resultado some', async () => {
    answer([make('Ana', FRIDAY), make('Edu', SATURDAY, { status: 'completed' }), make('Bia', '2027-01-10')]);
    await show();
    await act(async () => useAgendaStore.getState().toggleStatus('confirmed'));
    expect(screen.queryByText('Sábado, 9 de janeiro')).toBeNull();
    expect(screen.getByText('Domingo, 10 de janeiro')).toBeTruthy();
  });

  it('ver próxima semana atravessa o ano, sem repetir quem está nas pontas dos dois meses', async () => {
    // 1 de janeiro vem nas duas buscas: na de dezembro e na de janeiro
    answer([make('Ana', '2026-12-28'), make('Edu', '2027-01-01'), make('Gil', '2027-01-06')]);
    await show('2026-12-28');
    expect(screen.queryByText('Quarta-feira, 6 de janeiro')).toBeNull();
    await pressText('Ver próxima semana');
    expect(await screen.findByText('Quarta-feira, 6 de janeiro')).toBeTruthy();
    expect(screen.getAllByText('Sexta-feira, 1 de janeiro')).toHaveLength(1);
    await press('Sexta-feira, 1 de janeiro, 1 atendimento · R$\u00a050,00');
    expect(screen.getAllByText('Edu')).toHaveLength(1);
  });

  it('o + de cada dia leva a data dele', async () => {
    answer(week);
    await show();
    await press('Novo agendamento: Sábado, 9 de janeiro');
    expect(router.navigate).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ date: SATURDAY }) })
    );
  });

  it('a atualização busca os dois meses e mantém aberto o dia que o dono abriu', async () => {
    answer([make('Ana', '2027-01-25'), make('Gil', '2027-02-03')]);
    await show('2027-01-25');
    await pressText('Ver próxima semana');
    await press(/^Quarta-feira, 3 de fevereiro/);
    expect(screen.getByText('Gil')).toBeTruthy();
    answer([make('Ana', '2027-01-25'), make('Rui', '2027-01-25'), make('Gil', '2027-02-03'), make('Lia', '2027-02-03')]);
    await act(async () => useAppointmentStore.getState().refresh());
    expect(screen.getByText('Rui')).toBeTruthy();
    expect(screen.getByText('Lia')).toBeTruthy();
  });

  it('com a Home parada, a busca de cada minuto cobre os dois meses', async () => {
    const originalState = AppState.currentState;
    const setState = (value: string) => Object.defineProperty(AppState, 'currentState', { value, configurable: true, writable: true });
    setState('active');
    const real = global.setInterval;
    const everyMinute: (() => void)[] = [];
    const spy = jest.spyOn(global, 'setInterval').mockImplementation(((run: () => void, delay: number) => {
      if (delay !== 60_000) return real(run, delay);
      everyMinute.push(run);
      return 0;
    }) as never);
    answer([make('Ana', '2027-01-25'), make('Gil', '2027-02-03')]);
    await show('2027-01-25');
    everyMinute.length = 0;
    await pressText('Ver próxima semana');
    await waitFor(() => expect(useAppointmentStore.getState().isLoading).toBe(false));
    answer([make('Ana', '2027-01-25'), make('Gil', '2027-02-03'), make('Lia', '2027-02-03')]);
    // Só os intervalos criados com a lista de dois meses
    await act(async () => everyMinute.forEach((run) => run()));
    await press(/^Quarta-feira, 3 de fevereiro/);
    expect(await screen.findByText('Lia')).toBeTruthy();
    spy.mockRestore();
    setState(originalState);
  });

  it('o mês seguinte falha: mantém o que já existe e oferece tentar de novo', async () => {
    answer([make('Ana', '2027-01-25')]);
    await show('2027-01-25');
    fetchMock.mockImplementation(async ({ from, onlyOpen }) => {
      if (onlyOpen) return [];
      if (from === '2027-02-01') throw new Error('sem rede');
      return [make('Ana', '2027-01-25')];
    });
    await pressText('Ver próxima semana');
    expect(await screen.findByText('Tentar novamente')).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();
    answer([make('Ana', '2027-01-25'), make('Gil', '2027-02-03')]);
    await pressText('Tentar novamente');
    expect(await screen.findByText('Quarta-feira, 3 de fevereiro')).toBeTruthy();
  });

  it('escondidos, nenhum valor aparece nem é lido em voz alta', async () => {
    answer(week, [make('Téo', '2020-01-02')]);
    await show();
    await pressText('Para concluir (1)');
    await press(/^Sábado, 9 de janeiro/);
    expect(everything()).toContain('R$');
    await act(async () => useAgendaStore.getState().toggleValue());
    expect(everything()).not.toMatch(/R\$|50,00/);
    expect(screen.getByText('Téo')).toBeTruthy();
  });
});

describe('filtros', () => {
  const day = [
    make('Ana', FRIDAY, { source: 'link' }),
    make('Rui', FRIDAY, { employee_id: 'e2', employee_name: 'Caio' }),
    make('Lia', FRIDAY, { status: 'canceled' }),
    make('Gil', SATURDAY, { status: 'completed', source: 'app' }),
  ];
  const summaryOf = () => screen.getByLabelText(/^Sexta-feira, 8 de janeiro/).props.accessibilityLabel;
  const team = (size: number): Employee[] =>
    ['Bruno', 'Caio', 'José', 'Davi', 'Eva', 'Fábio', 'Gabi', 'Hugo', 'Iara', 'Janaina']
      .slice(0, size)
      .map((name, index) => ({ ...caio, id: `e${index + 1}`, name }));

  it('dropdown mostra as quantidades, filtra e recolhe na mesma janela', async () => {
    answer(day);
    await show(FRIDAY, team(10));
    await press('Filtros');
    await press('Profissional: Todos os profissionais');
    expect(screen.getByLabelText('Filtrar: Todos os profissionais, 3 atendimentos')).toBeTruthy();
    expect(screen.getByLabelText('Filtrar: Janaina, 0 atendimentos')).toBeTruthy();
    await press('Filtrar: Caio, 1 atendimento');
    expect(screen.getByLabelText('Profissional: Caio').props.accessibilityState.expanded).toBe(false);
    expect(useModalStore.getState().activeModal).toBe('FILTER');
    await pressText('Ver 1 agendamento');
    expect(useModalStore.getState().activeModal).toBeNull();
    expect(screen.getByText('Rui')).toBeTruthy();
    expect(screen.queryByText('Ana')).toBeNull();
  });

  it('busca só a partir de 6 profissionais, sem ligar para acento nem maiúscula', async () => {
    await show(FRIDAY, team(5));
    await press('Filtros');
    await press('Profissional: Todos os profissionais');
    expect(screen.queryByLabelText('Buscar profissional')).toBeNull();
    await act(async () => useEmployeeStore.setState({ employees: team(6) }));
    await fireEvent.changeText(screen.getByLabelText('Buscar profissional'), 'jOSE ');
    expect(screen.getByText('José')).toBeTruthy();
    expect(screen.queryByText('Caio')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Buscar profissional'), 'zzz');
    expect(screen.getByText('Nenhum profissional com esse nome.')).toBeTruthy();
  });

  it('com um só ativo não há "Profissional", e quem é desativado sai do filtro', async () => {
    answer(day);
    await show();
    await act(async () => useAgendaStore.getState().selectEmployee('e2'));
    expect(screen.queryByText('Ana')).toBeNull();
    await act(async () => useEmployeeStore.setState({ employees: [bruno, { ...caio, active: false }] }));
    expect(screen.getByText('Ana')).toBeTruthy();
    await press('Filtros');
    expect(screen.queryByText('Profissional')).toBeNull();
    expect(screen.getByText('Situação')).toBeTruthy();
  });

  const marked = () => Object.keys(mockCalendar.mock.calls.at(-1)?.[0].markedDates ?? {});

  it('profissional vale para a lista, as pendências, os dias marcados e o resumo', async () => {
    const old = [make('Téo', '2020-01-02'), make('Zeca', '2020-01-02', { employee_id: 'e2' })];
    answer(day, old);
    await show();
    expect(marked()).toEqual([FRIDAY, SATURDAY]);
    await act(async () => useAgendaStore.getState().selectEmployee('e2'));
    expect(screen.queryByText('Ana')).toBeNull();
    expect(screen.queryByText('Sábado, 9 de janeiro')).toBeNull();
    expect(screen.getByText('Para concluir (1)')).toBeTruthy();
    expect(marked()).toEqual([FRIDAY]);
    // No botão de filtro e no resumo do topo
    expect(screen.getAllByText('1')).toHaveLength(2);
  });

  it('situações se somam entre si e se cruzam com origem e profissional', async () => {
    answer(day);
    await show();
    await press('Filtros');
    expect(screen.queryByLabelText('Pendente')).toBeNull();
    await press('Confirmado');
    await press('Cancelado');
    expect(screen.getByText('Ver 3 agendamentos')).toBeTruthy();
    // Sem origem gravada conta como app
    await press('Pelo app');
    expect(screen.getByText('Ver 2 agendamentos')).toBeTruthy();
    await press('Pelo link');
    expect(screen.getByText('Ver 1 agendamento')).toBeTruthy();
    await act(async () => useAgendaStore.getState().selectEmployee('e2'));
    expect(screen.getByText('Ver 0 agendamentos')).toBeTruthy();
  });

  it('situação e origem não mudam o resumo, os dias marcados nem as pendências', async () => {
    answer(day, [make('Téo', '2020-01-02')]);
    await show();
    const before = marked();
    expect(screen.getByText('2')).toBeTruthy();
    await act(async () => useAgendaStore.getState().toggleStatus('canceled'));
    await act(async () => useAgendaStore.getState().toggleOrigin('app'));
    expect(screen.getByText('Lia')).toBeTruthy();
    expect(screen.queryByText('Ana')).toBeNull();
    expect(marked()).toEqual(before);
    expect(screen.getByText('Para concluir (1)')).toBeTruthy();
    // No botão de filtro e no resumo do topo
    expect(screen.getAllByText('2')).toHaveLength(2);
  });

  it('o botão conta os filtros, a etiqueta tira um e limpar tira todos', async () => {
    answer(day);
    await show();
    const { selectEmployee, toggleStatus, toggleOrigin } = useAgendaStore.getState();
    await act(async () => {
      selectEmployee('e1');
      toggleStatus('confirmed');
      toggleOrigin('link');
    });
    expect(screen.getByLabelText('Filtros, 3 ativos')).toBeTruthy();
    await press('Remover filtro Pelo link');
    expect(screen.getByLabelText('Filtros, 2 ativos')).toBeTruthy();
    await press('Filtros, 2 ativos');
    await pressText('Limpar');
    await pressText('Ver 4 agendamentos');
    expect(screen.getByLabelText('Filtros')).toBeTruthy();
    expect(screen.getByText('Rui')).toBeTruthy();
  });

  it('diz quantos de quantos e, sem resultado, oferece limpar', async () => {
    answer(day);
    await show();
    expect(summaryOf()).toBe('Sexta-feira, 8 de janeiro, 2 atendimentos · R$\u00a0100,00');
    await act(async () => useAgendaStore.getState().toggleStatus('confirmed'));
    expect(summaryOf()).toBe('Sexta-feira, 8 de janeiro, Mostrando 2 de 3 agendamentos');
    await act(async () => {
      useAgendaStore.getState().toggleStatus('confirmed');
      useAgendaStore.getState().toggleStatus('no_show');
    });
    expect(screen.getByText('Nenhum atendimento com estes filtros.')).toBeTruthy();
    await pressText('Limpar filtros');
    expect(screen.getByText('Ana')).toBeTruthy();
  });

  it('os filtros continuam ao trocar de dia e não ficam gravados no aparelho', async () => {
    const { toggleStatus, toggleOrigin, selectEmployee, selectDate } = useAgendaStore.getState();
    toggleStatus('confirmed');
    toggleOrigin('link');
    selectEmployee('e1');
    selectDate(SATURDAY);
    const active = { statuses: ['confirmed'], origin: 'link', employeeId: 'e1' };
    expect(useAgendaStore.getState()).toMatchObject(active);
    // O que volta ao abrir o app de novo
    expect(useAgendaStore.persist.getOptions().partialize?.(useAgendaStore.getState())).toEqual({
      period: 'day', isValueHidden: false,
    });
    // Sair da conta
    await act(async () => useAuthStore.getState().logout());
    expect(useAgendaStore.getState()).toMatchObject({ statuses: [], origin: null, employeeId: null });
  });
});
