import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { router } from 'expo-router';

import { Employee } from '~/models/employee.model';
import { employeeService } from '~/services/employeeService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useModalStore } from '~/store/useModalStore';
import { useToastStore } from '~/store/useToastStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { ModalNewEmployee } from './ModalNewEmployee.view';

jest.mock('~/services/employeeService', () => ({ employeeService: { createEmployee: jest.fn() } }));
const create = jest.mocked(employeeService.createEmployee);

const bruno: Employee = {
  id: 'e2', name: 'Bruno', phone: null, avatar_url: null, active: true,
  is_owner: false, all_services: true, service_ids: [], working_hours: null,
};
const NAME = 'Nome do profissional';
const save = async () => {
  await fireEvent.press(screen.getByLabelText('Salvar'));
};

beforeEach(async () => {
  useEmployeeStore.setState({ employees: [], isFresh: true });
  useModalStore.setState({ activeModal: 'EMPLOYEE' });
  useToastStore.setState({ visible: false, description: '', title: undefined });
  await renderWithProviders(<ModalNewEmployee />);
});

it.each([
  ['', 'Nome é obrigatório'],
  ['A', 'Mínimo de 2 caracteres'],
])('[TDD-13] nome "%s" mostra o erro e não grava', async (name, message) => {
  await fireEvent.changeText(screen.getByPlaceholderText(NAME), name);
  await save();
  await waitFor(() => expect(screen.getByText(message)).toBeTruthy());
  expect(create).not.toHaveBeenCalled();
});

it('[TDD-14] grava, fecha e abre a tela do profissional', async () => {
  create.mockResolvedValue(bruno);
  await fireEvent.changeText(screen.getByPlaceholderText(NAME), ' Bruno ');
  await save();
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/employee/e2'));
  expect(create.mock.calls).toEqual([[{ name: 'Bruno', phone: null, avatar_url: null }]]);
  expect(useEmployeeStore.getState().employees).toEqual([bruno]);
  expect(useModalStore.getState().activeModal).toBeNull();
});

it('[TDD-23] falha mantém a janela e o que foi digitado', async () => {
  create.mockRejectedValue(new Error('sem rede'));
  await fireEvent.changeText(screen.getByPlaceholderText(NAME), 'Bruno');
  await save();
  await waitFor(() => expect(useToastStore.getState().description).toBe('Não foi possível salvar. Tente novamente.'));
  expect(screen.getByDisplayValue('Bruno')).toBeTruthy();
  expect(router.push).not.toHaveBeenCalled();
});

it('[TDD-10] cadastro de outra conta não aparece nem abre a tela', async () => {
  let finish: (employee: Employee) => void = () => undefined;
  create.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  await fireEvent.changeText(screen.getByPlaceholderText(NAME), 'Bruno');
  await save();
  await waitFor(() => expect(create).toHaveBeenCalled());
  await save();
  await act(async () => {
    bumpAccountVersion();
    finish(bruno);
  });
  expect(create).toHaveBeenCalledTimes(1);
  expect(useEmployeeStore.getState().employees).toEqual([]);
  expect(router.push).not.toHaveBeenCalled();
});
