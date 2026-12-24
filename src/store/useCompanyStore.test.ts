import { Company } from '~/models/company.model';
import { companyService } from '~/services/companyService';

import { bumpAccountVersion } from './accountVersion';
import { useAuthStore } from './useAuthStore';
import { useCompanyStore } from './useCompanyStore';

jest.mock('~/services/companyService', () => ({ companyService: { getCompanyByOwner: jest.fn() } }));

const getCompany = companyService.getCompanyByOwner as jest.Mock;
const make = (company_name: string) => ({ id: 'company-1', company_name }) as Company;
const state = () => useCompanyStore.getState();

beforeEach(() => state().clearCompany());

it('[TDD-12] carrega a empresa e libera a gravação', async () => {
  getCompany.mockResolvedValue(make('Ana'));
  await state().fetchCompany();
  expect(state()).toMatchObject({ company: make('Ana'), isFresh: true, isLoading: false, hasLoadError: false });
});

it.each([
  ['a busca falha', () => getCompany.mockRejectedValue(new Error('sem rede'))],
  ['a empresa não existe', () => getCompany.mockResolvedValue(null)],
])('[TDD-14] mantém o que estava salvo e bloqueia a gravação quando %s', async (_name, mock) => {
  useCompanyStore.setState({ company: make('Salva') });
  mock();
  await state().fetchCompany();
  expect(state()).toMatchObject({ company: make('Salva'), isFresh: false, isLoading: false, hasLoadError: true });
});

it('[TDD-29] ignora a resposta de uma conta anterior', async () => {
  getCompany.mockImplementation(async () => {
    bumpAccountVersion();
    state().clearCompany();
    return make('Conta antiga');
  });
  await state().fetchCompany();
  expect(state()).toMatchObject({ company: null, isFresh: false, isLoading: false });
});

it('[TDD-29] uma busca antiga não desfaz o que acabou de ser gravado', async () => {
  getCompany.mockImplementation(async () => {
    state().setCompany(make('Nova'));
    return make('Antiga');
  });
  await state().fetchCompany();
  expect(state()).toMatchObject({ company: make('Nova'), isFresh: true, isLoading: false });
});

it('[TDD-29] a falha de uma busca antiga não derruba a mais recente', async () => {
  let fail: (error: Error) => void = () => undefined;
  getCompany.mockReturnValueOnce(new Promise((_resolve, reject) => (fail = reject)));
  getCompany.mockResolvedValueOnce(make('Ana'));
  const old = state().fetchCompany();
  await state().fetchCompany();
  fail(new Error('sem rede'));
  await old;
  expect(state()).toMatchObject({ company: make('Ana'), isFresh: true, hasLoadError: false });
});

it('[TDD-29] sair apaga a empresa do aparelho', async () => {
  state().setCompany(make('Ana'));
  await useAuthStore.getState().logout();
  expect(state().company).toBeNull();
});
