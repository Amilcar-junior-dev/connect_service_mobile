import React from 'react';

import { router } from 'expo-router';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';


import { AgendaSummary } from '~/components/topSheet/AgendaSummary.view';
import { Employee } from '~/models/employee.model';
import { appointmentService } from '~/services/appointmentService';
import { employeeService } from '~/services/employeeService';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { booking, bruno, caio, TODAY } from '~/utils/testing/appointmentFixtures';

import { ExpandableCalendarScreen } from './ExpandableCalendar.view';

const mockCalendar = jest.fn((_props: { markedDates: object }) => null);
jest.mock('react-native-calendars', () => ({
  CalendarProvider: ({ children }: { children: React.ReactNode }) => children,
  ExpandableCalendar: (props: { markedDates: object }) => mockCalendar(props),
  LocaleConfig: { locales: {} },
}));
jest.mock('~/contexts/TabBarContext', () => ({ useTabBar: () => ({ tabBarOffset: { value: 0 } }) }));
jest.mock('~/services/appointmentService', () => ({ appointmentService: { fetchAppointments: jest.fn() } }));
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
  useAgendaStore.setState({ selectedDate: TODAY });
  fetchMock.mockImplementation(async ({ onlyOpen }) => (onlyOpen ? [old, later] : list));
});

it('[TDD-14] mostra só o dia tocado e marca os dias com atendimento', async () => {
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
  await press('Novo agendamento neste dia');
  expect(router.navigate).toHaveBeenCalledWith(
    expect.objectContaining({ params: expect.objectContaining({ date: TODAY }) })
  );
});

it('[TDD-15] filtro só com mais de um profissional ativo', async () => {
  await open([bruno, { ...caio, active: false }]);
  expect(screen.queryByLabelText('Filtrar: Todos')).toBeNull();
});

it('[TDD-15] filtrar muda a lista e o resumo', async () => {
  await open();
  await press('Filtrar: Caio');
  expect(screen.queryByText('Ana')).toBeNull();
  expect(screen.getByText('Rui')).toBeTruthy();
  expect(screen.getByText('1')).toBeTruthy();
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
  await press('Esconder valores');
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
