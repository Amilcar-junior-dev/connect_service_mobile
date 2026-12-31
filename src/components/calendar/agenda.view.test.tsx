import React from 'react';
import { AppState } from 'react-native';

import { router } from 'expo-router';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';


import { GlobalModalManager } from '~/components/modals/GlobalModalManager';
import { AgendaSummary } from '~/components/topSheet/AgendaSummary.view';
import { Employee } from '~/models/employee.model';
import { appointmentService } from '~/services/appointmentService';
import { bookingInboxService } from '~/services/bookingInboxService';
import { employeeService } from '~/services/employeeService';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useModalStore } from '~/store/useModalStore';
import { booking, bruno, caio, TODAY } from '~/utils/testing/appointmentFixtures';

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
jest.mock('~/services/bookingInboxService', () => ({ bookingInboxService: { fetchInbox: jest.fn(async () => ({ entries: [], seenAt: null })) } }));
jest.mock('~/services/employeeService', () => ({ employeeService: { fetchEmployees: jest.fn() } }));
jest.mock('~/utils/localDate', () => ({ ...jest.requireActual('~/utils/localDate'), todayIso: () => '2027-01-05' }));

const fetchMock = jest.mocked(appointmentService.fetchAppointments);
const list = [
  booking,
  { ...booking, id: 'a2', client_name: 'Rui', employee_id: 'e2', employee_name: 'Caio', start_time: '11:00', end_time: '11:30' },
  { ...booking, id: 'a3', client_name: 'Lia', status: 'canceled' as const },
  { ...booking, id: 'a4', client_name: 'Edu', appointment_date: '2027-01-08' },
  { ...booking, id: 'a5', client_name: 'Gil', appointment_date: '2027-01-20' },
  { ...booking, id: 'a6', client_name: 'Bia', appointment_date: '2027-01-21', status: 'no_show' as const },
];
const old = { ...booking, id: 'a7', client_name: 'Téo', appointment_date: '2020-01-02' };
const later = { ...booking, id: 'a8', client_name: 'Zeca', appointment_date: '2999-01-02' };

const open = async (team: Employee[] = [bruno, caio]) => {
  jest.mocked(employeeService.fetchEmployees).mockResolvedValue(team);
  await render(
    <>
      <AgendaSummary />
      <ExpandableCalendarScreen />
      <GlobalModalManager />
    </>
  );
  await waitFor(() => expect(useAppointmentStore.getState().isLoading).toBe(false));
};
const press = async (label: string) => {
  await fireEvent.press(screen.getByLabelText(label));
};

beforeEach(() => {
  useAppointmentStore.getState().clearAppointments();
  useEmployeeStore.getState().clearEmployees();
  useAgendaStore.getState().resetAgenda();
  useModalStore.getState().closeModal();
  useAgendaStore.setState({ selectedDate: TODAY });
  fetchMock.mockImplementation(async ({ onlyOpen }) => (onlyOpen ? [old, later] : list));
});

it('[TDD-14] mostra os agendamentos do dia tocado e marca os dias com atendimento', async () => {
  await open();
  expect(screen.getByText('Terça-feira, 5 de janeiro')).toBeTruthy();
  expect(screen.getByText('Ana')).toBeTruthy();
  expect(screen.queryByText('Edu')).toBeNull();
  // Falta e cancelado não marcam o dia
  expect(Object.keys(mockCalendar.mock.calls.at(-1)?.[0].markedDates ?? {})).toEqual([TODAY, '2027-01-08', '2027-01-20']);

  await act(async () => useAgendaStore.getState().selectDate('2027-01-08'));
  expect(await screen.findByText('Edu')).toBeTruthy();
  expect(screen.queryByText('Ana')).toBeNull();
  await act(async () => useAgendaStore.getState().selectDate('2027-01-09'));
  expect(await screen.findByText('Nenhum agendamento neste dia.')).toBeTruthy();
});

it('[TDD-14] marcar pelo dia leva a data', async () => {
  await open();
  await press('Novo agendamento: Terça-feira, 5 de janeiro');
  expect(router.navigate).toHaveBeenCalledWith(
    expect.objectContaining({ params: expect.objectContaining({ date: TODAY }) })
  );
});

it('[TDD-15] filtro só com mais de um profissional ativo', async () => {
  await open([bruno, { ...caio, active: false }]);
  await press('Filtros');
  expect(screen.queryByLabelText(/^Profissional: /)).toBeNull();
});

it('[TDD-15] filtrar muda a lista e o resumo', async () => {
  await open();
  await press('Filtros');
  await press('Profissional: Todos os profissionais');
  await press('Filtrar: Caio, 1 atendimento');
  await fireEvent.press(screen.getByText('Ver 1 agendamento'));
  expect(screen.queryByText('Ana')).toBeNull();
  expect(screen.getByText('Rui')).toBeTruthy();
  // No botão de filtro e no resumo do topo
  expect(screen.getAllByText('1')).toHaveLength(2);
});

it('[TDD-16] dia, semana e mês somam sem cancelados e faltas, e o valor pode sumir', async () => {
  await open([bruno]);
  expect(screen.getByText('2')).toBeTruthy();
  await press('Resumo: Semana');
  expect(screen.getByText('3')).toBeTruthy();
  expect(screen.getByText('04/01/2027 a 10/01/2027')).toBeTruthy();
  await press('Resumo: Mês');
  expect(screen.getByText('4')).toBeTruthy();
  expect(screen.getByText(/200,00/)).toBeTruthy();
  await act(async () => useAgendaStore.getState().toggleValue());
  expect(JSON.stringify(screen.toJSON(), (key, value) => (key === 'refreshControl' ? undefined : value))).not.toContain('R$');
});

it('[TDD-17] lista o que já terminou e falta concluir', async () => {
  await open();
  expect(screen.queryByText('Téo')).toBeNull();
  await fireEvent.press(screen.getByText('Para concluir (1)'));
  expect(screen.getByText('Téo')).toBeTruthy();
  expect(screen.queryByText('Zeca')).toBeNull();
});

it('[TDD-19] sem internet e sem agenda salva mostra o erro, sem R$ 0,00', async () => {
  fetchMock.mockRejectedValue(new Error('sem rede'));
  await open();
  expect(screen.getByText('Não foi possível carregar a agenda.')).toBeTruthy();
  expect(screen.getByText('Não foi possível carregar o resumo.')).toBeTruthy();
  expect(screen.queryByText(/R\$/)).toBeNull();
  expect(screen.queryByText('Nenhum agendamento neste dia.')).toBeNull();
});

it('[TDD-19] sem internet mostra a última agenda salva', async () => {
  useAppointmentStore.setState({ months: { '2027-01': list } });
  fetchMock.mockRejectedValue(new Error('sem rede'));
  await open();
  expect(screen.getByText(/última agenda salva/)).toBeTruthy();
  expect(screen.getByText('Ana')).toBeTruthy();
});

it('[TDD-21] outra tela gravou: a agenda mostra o novo', async () => {
  await open();
  fetchMock.mockResolvedValue([{ ...booking, id: 'a10', client_name: 'Novo' }]);
  await act(async () => useAppointmentStore.getState().refresh());
  expect(await screen.findByText('Novo')).toBeTruthy();
});

it('[TDD-14] começar a busca não redesenha o calendário, que ficaria invisível', async () => {
  fetchMock.mockRejectedValue(new Error('sem rede'));
  await open();
  await act(async () => useAppointmentStore.getState().refresh());
  expect(mockCalendar).toHaveBeenCalledTimes(1);
});

it('[TDD-16] o resumo conta o valor ajustado', async () => {
  fetchMock.mockResolvedValue([{ ...booking, total_price: 40, original_price: 50 }]);
  await open([bruno]);
  expect(screen.getAllByText(/40,00/).length).toBeGreaterThan(0);
  expect(screen.queryByText(/50,00/)).toBeNull();
});

it('[TDD-10] busca os avisos da página ao abrir a Home, ao voltar para o app e ao puxar a lista', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  const fetchInbox = jest.mocked(bookingInboxService.fetchInbox);
  await open();
  expect(fetchInbox).toHaveBeenCalledTimes(1);
  await act(async () => listen.mock.calls.forEach(([, onChange]) => onChange('active')));
  expect(fetchInbox).toHaveBeenCalledTimes(2);
  const [list] = screen.container.queryAll((node) => Boolean(node.props.refreshControl));
  await act(async () => list.props.refreshControl.props.onRefresh());
  expect(fetchInbox).toHaveBeenCalledTimes(3);
});

it('[TDD-10] voltar para a Home busca de novo a agenda e os avisos', async () => {
  const focus = jest.spyOn(jest.requireMock('expo-router'), 'useFocusEffect');
  await open();
  const onFocus = focus.mock.calls.at(-1)?.[0] as () => void;
  jest.mocked(bookingInboxService.fetchInbox).mockClear();
  fetchMock.mockClear();
  await act(async () => onFocus());
  expect(bookingInboxService.fetchInbox).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalled();
});

it('[TDD-21] só puxar a agenda mostra a rodinha; busca automática não, porque ficaria presa no iPhone', async () => {
  await open();
  const pull = () => screen.container.queryAll((node) => Boolean(node.props.refreshControl))[0].props.refreshControl.props;
  let finish: (value: never[]) => void = () => undefined;
  fetchMock.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await act(async () => {
    useAppointmentStore.getState().refresh();
  });
  expect(useAppointmentStore.getState().isLoading).toBe(true);
  expect(pull().refreshing).toBe(false);
  await act(async () => {
    pull().onRefresh();
  });
  expect(pull().refreshing).toBe(true);
  await act(async () => finish([]));
  expect(pull().refreshing).toBe(false);
});

describe('busca a cada minuto, com a Home aberta', () => {
  const fetchInbox = jest.mocked(bookingInboxService.fetchInbox);
  const originalState = AppState.currentState;
  const setAppState = (state: string) => Object.defineProperty(AppState, 'currentState', { value: state, configurable: true, writable: true });
  let ticks: (() => void)[] = [];
  const minute = () => act(async () => ticks.forEach((tick) => tick()));

  beforeEach(() => {
    ticks = [];
    setAppState('active');
    const realSetInterval = global.setInterval;
    jest.spyOn(global, 'setInterval').mockImplementation(((run: () => void, delay: number) => {
      if (delay !== 60_000) return realSetInterval(run, delay);
      ticks.push(run);
      return run;
    }) as never);
    const realClearInterval = global.clearInterval;
    jest.spyOn(global, 'clearInterval').mockImplementation(((id: never) => {
      if (typeof id !== 'function') return realClearInterval(id);
      ticks = ticks.filter((tick) => tick !== id);
    }) as never);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    setAppState(originalState);
  });

  it('[TDD-10] mostra o que chegou pela página, sem redesenhar o calendário à toa', async () => {
    await open();
    fetchInbox.mockClear();
    const drawn = mockCalendar.mock.calls.length;
    fetchMock.mockImplementation(async ({ onlyOpen }) => (onlyOpen ? [] : [...list, { ...booking, id: 'a11', client_name: 'Pelo link' }]));
    await minute();
    expect(fetchInbox).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Pelo link')).toBeTruthy();
    expect(mockCalendar.mock.calls.length).toBe(drawn);
  });

  it('[TDD-10] não busca com o app em segundo plano nem com outra busca em andamento', async () => {
    await open();
    fetchInbox.mockClear();
    setAppState('background');
    await minute();
    expect(fetchInbox).not.toHaveBeenCalled();
    setAppState('active');
    useAppointmentStore.setState({ isLoading: true });
    await minute();
    expect(fetchInbox).not.toHaveBeenCalled();
  });

  it('[TDD-10] para ao sair da Home', async () => {
    let leave: (() => void) | void = undefined;
    const { useEffect } = jest.requireActual<typeof React>('react');
    jest.spyOn(jest.requireMock('expo-router'), 'useFocusEffect').mockImplementation(((effect: () => (() => void) | void) => {
      useEffect(() => {
        leave = effect();
      }, [effect]);
    }) as never);
    await open();
    fetchInbox.mockClear();
    await act(async () => leave?.());
    await minute();
    expect(fetchInbox).not.toHaveBeenCalled();
  });

  it('[TDD-21] sem internet, a mensagem de erro não pisca a cada minuto', async () => {
    fetchMock.mockRejectedValue(new Error('sem rede'));
    await open();
    expect(screen.getByText('Tentar novamente')).toBeTruthy();
    fetchMock.mockReturnValue(new Promise(() => undefined));
    await minute();
    expect(useAppointmentStore.getState().isLoading).toBe(true);
    expect(screen.getByText('Tentar novamente')).toBeTruthy();
    expect(screen.queryByLabelText('Carregando agenda')).toBeNull();
  });
});
