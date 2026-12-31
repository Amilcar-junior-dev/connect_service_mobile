import { AppState } from 'react-native';

import { act, fireEvent, renderHook, screen } from '@testing-library/react-native';
import { Redirect, router } from 'expo-router';

import { useAccountCheck } from '~/hooks/useAccountCheck';
import type { Company } from '~/models/company.model';
import { accountDeletionService } from '~/services/accountDeletionService';
import { companyService } from '~/services/companyService';
import { decideDestination } from '~/store/accountEntry';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { AccountEntryScreen } from './accountEntry.view';

jest.mock('~/services/companyService', () => ({ companyService: { getCompanyByOwner: jest.fn() } }));
jest.mock('~/services/accountDeletionService', () => ({ accountDeletionService: { getPurgeDate: jest.fn() } }));

const HOME = '/(private)/(tabs)/home';
const PURGE_AT = '2027-01-30T12:00:00Z';
const ready = { id: 'company-1', company_name: 'Studio Ana', onboarding_completed: true } as Company;
const pending = { ...ready, onboarding_completed: false };
const getCompany = companyService.getCompanyByOwner as jest.Mock;
const getPurgeDate = jest.mocked(accountDeletionService.getPurgeDate);
const redirected = () => jest.mocked(Redirect).mock.calls.at(-1)?.[0];
const visited = () => jest.mocked(router.replace).mock.calls.map(([href]) => href);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  getCompany.mockReset().mockResolvedValue(ready);
  getPurgeDate.mockReset().mockResolvedValue(null);
  useAuthStore.setState({ token: 'token-a', user: { name: 'ana', email: 'ana@example.com' }, purgeAt: null, isSigningOut: false });
  useCompanyStore.getState().clearCompany();
});
afterEach(() => jest.useRealTimers());

it.each([
  ['exclusão pedida', ready, PURGE_AT, 'deletion'],
  ['exclusão pedida sem empresa', null, PURGE_AT, 'deletion'],
  ['sem empresa', null, null, 'onboarding'],
  ['configuração pela metade', pending, null, 'onboarding'],
  ['empresa pronta', ready, null, 'home'],
])('[TDD-01] destino de quem está com %s', (_name, company, purgeAt, destination) => {
  expect(decideDestination({ company, purgeAt }).destination).toBe(destination);
});

describe('reabrir o app', () => {
  it('[TDD-01] sem sessão vai ao login sem consultar nada', async () => {
    useAuthStore.setState({ token: null });
    await renderWithProviders(<AccountEntryScreen />);
    expect(redirected()).toEqual({ href: '/login' });
    expect(visited()).toEqual([]);
    expect(getCompany).not.toHaveBeenCalled();
  });

  it('[TDD-02] sem ter concluído a configuração, volta para ela', async () => {
    getCompany.mockResolvedValue(null);
    await renderWithProviders(<AccountEntryScreen />);
    expect(visited()).toEqual(['/onboarding']);
  });

  it('[TDD-01] com a exclusão pedida, abre a tela de exclusão mesmo com a empresa salva', async () => {
    useCompanyStore.setState({ company: ready });
    getPurgeDate.mockResolvedValue(PURGE_AT);
    await renderWithProviders(<AccountEntryScreen />);
    expect(visited()).toEqual(['/account-deletion']);
  });

  it('[TDD-01] com a empresa pronta, guarda os dados e abre a Home', async () => {
    await renderWithProviders(<AccountEntryScreen />);
    expect(visited()).toEqual([HOME]);
    expect(useCompanyStore.getState()).toMatchObject({ company: ready, isFresh: true });
  });

  it('[TDD-01] sem internet e com a empresa salva, abre a Home', async () => {
    useCompanyStore.setState({ company: ready });
    getCompany.mockRejectedValue(new Error('sem rede'));
    await renderWithProviders(<AccountEntryScreen />);
    expect(visited()).toEqual([HOME]);
  });

  it('[TDD-01] internet que não responde não segura quem tem a empresa salva', async () => {
    useCompanyStore.setState({ company: ready });
    getCompany.mockReturnValue(new Promise(() => undefined));
    await renderWithProviders(<AccountEntryScreen />);
    expect(visited()).toEqual([]);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(visited()).toEqual([HOME]);
  });

  it('[TDD-03] sem nada salvo, mostra o erro, tenta de novo e permite sair', async () => {
    getCompany.mockRejectedValueOnce(new Error('sem rede')).mockRejectedValueOnce(new Error('sem rede'));
    await renderWithProviders(<AccountEntryScreen />);
    expect(screen.getByText('Não foi possível carregar sua conta')).toBeTruthy();
    expect(visited()).toEqual([]);
    await fireEvent.press(screen.getByText('Tentar novamente'));
    expect(getCompany).toHaveBeenCalledTimes(2);
    // Enquanto tenta, mostra o carregamento
    getCompany.mockReturnValueOnce(new Promise(() => undefined));
    await fireEvent.press(screen.getByText('Tentar novamente'));
    expect(screen.getByLabelText('Carregando sua conta')).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(15000));
    await fireEvent.press(screen.getByText('Tentar novamente'));
    expect(visited()).toEqual([HOME]);
  });

  it('[TDD-03] sair do erro limpa a conta e leva ao login', async () => {
    getCompany.mockRejectedValue(new Error('sem rede'));
    await renderWithProviders(<AccountEntryScreen />);
    await fireEvent.press(screen.getByText('Sair'));
    expect(useAuthStore.getState().token).toBeNull();
    expect(redirected()).toEqual({ href: '/login' });
    expect(visited()).toEqual([]);
  });

  it('[TDD-11] ignora a resposta se a conta mudou durante a consulta', async () => {
    let answer = (_company: Company) => {};
    getCompany.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await renderWithProviders(<AccountEntryScreen />);
    bumpAccountVersion();
    await act(async () => answer(ready));
    expect(visited()).toEqual([]);
    expect(useCompanyStore.getState().company).toBeNull();
  });
});

describe('com o app aberto', () => {
  it('[TDD-01] exclusão pedida em outro aparelho tira da Home ao voltar para o app', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    await renderHook(() => useAccountCheck());
    expect(visited()).toEqual([]);
    getPurgeDate.mockResolvedValue(PURGE_AT);
    await act(async () => listen.mock.calls.at(-1)?.[1]('active'));
    expect(visited()).toEqual(['/account-deletion']);
  });

  it('[TDD-01] sem internet, confere de novo até conseguir', async () => {
    getCompany.mockRejectedValueOnce(new Error('sem rede')).mockResolvedValue(null);
    await renderHook(() => useAccountCheck());
    expect(visited()).toEqual([]);
    await act(async () => jest.advanceTimersByTimeAsync(30000));
    expect(visited()).toEqual(['/onboarding']);
  });

  it('[TDD-01] com tudo certo, não navega nem troca a empresa em edição', async () => {
    const current = { ...ready, company_name: 'Nome na tela' };
    useCompanyStore.setState({ company: current });
    await renderHook(() => useAccountCheck());
    expect(visited()).toEqual([]);
    expect(useCompanyStore.getState().company).toBe(current);
  });
});
