import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { router } from 'expo-router';

import { Company } from '~/models/company.model';
import { Employee } from '~/models/employee.model';
import { Service } from '~/models/service.model';
import { employeeService } from '~/services/employeeService';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useModalStore } from '~/store/useModalStore';
import { useServiceStore } from '~/store/useServiceStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { TeamSection } from './TeamSection.view';

jest.mock('~/services/employeeService', () => ({ employeeService: { fetchEmployees: jest.fn() } }));
const fetchMock = jest.mocked(employeeService.fetchEmployees);

const bruno: Employee = {
  id: 'e2', name: 'Bruno', phone: null, avatar_url: null, active: true,
  is_owner: false, all_services: true, service_ids: [], working_hours: null,
};
const ana: Employee = { ...bruno, id: 'e1', name: 'Ana', is_owner: true };

const setup = async () => {
  await renderWithProviders(<TeamSection isOpen onToggle={jest.fn()} />);
  await waitFor(() => expect(useEmployeeStore.getState().isLoading).toBe(false));
};
const isAddDisabled = () => screen.getByLabelText('Adicionar profissional').props.accessibilityState?.disabled;

beforeEach(() => {
  useEmployeeStore.getState().clearEmployees();
  useModalStore.setState({ activeModal: null });
  useCompanyStore.setState({ company: { avatar_url: 'https://cdn/dona.jpg' } as Company });
});

it('[TDD-08] mostra o dono com a marca "Você" e abre a tela de cada um', async () => {
  fetchMock.mockResolvedValue([ana, bruno]);
  await setup();
  expect(screen.getByText('Você')).toBeTruthy();
  await fireEvent.press(screen.getByText('Bruno'));
  expect(router.navigate).toHaveBeenCalledWith('/employee/e2');
  await fireEvent.press(screen.getByLabelText('Adicionar profissional'));
  expect(useModalStore.getState().activeModal).toBe('EMPLOYEE');
});

it('[TDD-20] desativado só aparece em "Mostrar desativados"', async () => {
  fetchMock.mockResolvedValue([ana, { ...bruno, active: false }]);
  await setup();
  expect(screen.queryByText('Bruno')).toBeNull();
  await fireEvent.press(screen.getByText('Mostrar desativados'));
  expect(screen.getByText('Bruno')).toBeTruthy();
  expect(screen.getByText('Desativado')).toBeTruthy();
});

it('[TDD-22] sem rede e sem cache mostra o erro, sem adicionar', async () => {
  fetchMock.mockRejectedValue(new Error('sem rede'));
  await setup();
  expect(screen.getByText('Não foi possível carregar a equipe.')).toBeTruthy();
  expect(isAddDisabled()).toBe(true);
});

it('[TDD-22] sem rede, com cache, mostra a última equipe, sem adicionar', async () => {
  useEmployeeStore.setState({ employees: [ana] });
  fetchMock.mockRejectedValue(new Error('sem rede'));
  await setup();
  expect(screen.getByText('Ana')).toBeTruthy();
  expect(screen.getByText(/última equipe salva/)).toBeTruthy();
  expect(isAddDisabled()).toBe(true);
});

it('[TDD-24] busca de novo quando um serviço é excluído com a seção aberta', async () => {
  useServiceStore.setState({ services: [{ id: 's1' } as Service] });
  fetchMock.mockResolvedValue([ana, { ...bruno, all_services: false, service_ids: ['s1'] }]);
  await setup();
  expect(screen.queryByText('Sem serviços')).toBeNull();
  fetchMock.mockResolvedValue([ana, { ...bruno, all_services: false }]);
  await act(async () => useServiceStore.setState({ services: [] }));
  await waitFor(() => expect(screen.getByText('Sem serviços')).toBeTruthy());
});

it('[TDD-24] lista própria vazia mostra "Sem serviços"', async () => {
  fetchMock.mockResolvedValue([ana, { ...bruno, all_services: false }]);
  await setup();
  expect(screen.getByText('Sem serviços')).toBeTruthy();
});
