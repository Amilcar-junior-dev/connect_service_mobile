import { Employee } from '~/models/employee.model';
import { employeeService } from '~/services/employeeService';

import { bumpAccountVersion } from './accountVersion';
import { mmkvStorage } from './mmkvStorage';
import { useEmployeeStore } from './useEmployeeStore';

jest.mock('~/services/employeeService', () => ({ employeeService: { fetchEmployees: jest.fn() } }));
const fetchMock = jest.mocked(employeeService.fetchEmployees);
const store = () => useEmployeeStore.getState();

const ana: Employee = {
  id: 'e1', name: 'Ana', phone: null, avatar_url: null, active: true,
  is_owner: true, all_services: true, service_ids: [], working_hours: null,
};
const defer = () => {
  let resolve: (value: Employee[]) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<Employee[]>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
};

beforeEach(() => store().clearEmployees());

it('[TDD-10] resposta e falha de outra conta são ignoradas', async () => {
  for (const end of ['resolve', 'reject'] as const) {
    const pending = defer();
    fetchMock.mockReturnValueOnce(pending.promise);
    const loading = store().fetchEmployees();
    bumpAccountVersion();
    store().clearEmployees();
    if (end === 'resolve') pending.resolve([ana]);
    else pending.reject(new Error('sem rede'));
    await loading;
    expect(store()).toMatchObject({ employees: [], isFresh: false, hasLoadError: false });
  }
});

it('[TDD-10] uma busca antiga não desfaz o que acabou de ser gravado', async () => {
  fetchMock.mockResolvedValueOnce([ana]);
  await store().fetchEmployees();
  const pending = defer();
  fetchMock.mockReturnValueOnce(pending.promise);
  const loading = store().fetchEmployees();
  store().patchEmployee('e1', { name: 'Ana Paula' });
  pending.resolve([ana]);
  await loading;
  expect(store()).toMatchObject({ employees: [{ ...ana, name: 'Ana Paula' }], isFresh: true, isLoading: false });
});

it('[TDD-11] sair limpa a equipe', async () => {
  fetchMock.mockResolvedValueOnce([ana]);
  await store().fetchEmployees();
  store().clearEmployees();
  expect(store()).toMatchObject({ employees: [], isFresh: false });
});

it('[TDD-11] descarta cadastros antigos que só existiam no aparelho', async () => {
  mmkvStorage.setItem(
    'employee-storage',
    JSON.stringify({ state: { employees: [{ id: '1', name: 'Léo', email: 'x' }] }, version: 0 })
  );
  await useEmployeeStore.persist.rehydrate();
  expect(store().employees).toEqual([]);
});
