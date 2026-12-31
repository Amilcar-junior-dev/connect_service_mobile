import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import RootLayout from '~/app/_layout';
import PrivateLayout from '~/app/(private)/_layout';
import AccountDeletionRoute from '~/app/account-deletion';
import EntryRoute from '~/app/index';
import type { Company } from '~/models/company.model';
import { accountDeletionService } from '~/services/accountDeletionService';
import { companyService } from '~/services/companyService';
import { checkAccount, closeStackedScreens, openAccount } from '~/store/accountEntry';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';

// Aqui o roteador é o de verdade: a pilha de telas é o que está em teste
jest.unmock('expo-router');
jest.mock('expo-linking', () => ({
  createURL: (path: string) => `connectservice://${path}`,
  resolveScheme: () => 'connectservice',
  getInitialURL: async () => null,
  getLinkingURL: () => null,
  useLinkingURL: () => null,
  addEventListener: () => ({ remove: () => undefined }),
}));
jest.mock('~/styles/global.css', () => ({}));
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true] }));
jest.mock('~/hooks/useReminders', () => ({ useReminders: jest.fn() }));
jest.mock('~/components/modals/GlobalModalManager', () => ({ GlobalModalManager: () => null }));
jest.mock('~/components/toast/ToastContainer.view', () => ({ ToastContainer: () => null }));
jest.mock('~/services/companyService', () => ({ companyService: { getCompanyByOwner: jest.fn() } }));
jest.mock('~/services/accountDeletionService', () => ({
  accountDeletionService: { getPurgeDate: jest.fn(), cancelDeletion: jest.fn() },
}));

const HOME = '/home';
const PURGE_AT = '2027-01-30T12:00:00-03:00';
const ready = { id: 'company-1', company_name: 'Studio Ana', onboarding_completed: true } as Company;
const getCompany = companyService.getCompanyByOwner as jest.Mock;
const getPurgeDate = jest.mocked(accountDeletionService.getPurgeDate);

const signIn = () => {
  useAuthStore.setState({ token: 'token-a', user: { name: 'ana', email: 'ana@example.com' }, isSigningOut: false });
};
let rendered: ReturnType<typeof renderRouter>;
const at = (path: string) => waitFor(() => expect(rendered.getPathname()).toBe(path));
const start = async () => {
  rendered = renderRouter(
    {
      _layout: RootLayout,
      index: EntryRoute,
      login: () => null,
      register: () => null,
      onboarding: () => null,
      'delete-account': () => null,
      'account-deletion': AccountDeletionRoute,
      '(private)/_layout': PrivateLayout,
      '(private)/(tabs)/home': () => null,
    },
    { initialUrl: '/' }
  );
  // O render é assíncrono, mas o tipo do renderRouter não diz isso
  await Promise.resolve(rendered as unknown);
};
/** O que a tela de login faz depois de o Supabase aceitar a senha. */
const enter = () =>
  act(async () => {
    signIn();
    const status = await checkAccount();
    closeStackedScreens();
    if (status) openAccount(status);
  });

beforeEach(() => {
  getCompany.mockReset().mockResolvedValue(ready);
  getPurgeDate.mockReset().mockResolvedValue(null);
  useAuthStore.setState({ token: null, user: null, purgeAt: null, isSigningOut: false });
  useCompanyStore.getState().clearCompany();
});

it.each([
  ['da Home', ready],
  ['da configuração inicial', null],
])('[TDD-10] excluir a partir %s, entrar de novo e voltar não reabre as telas da conta', async (_from, company) => {
  getCompany.mockResolvedValue(company);
  signIn();
  await start();
  await at(company ? HOME : '/onboarding');
  await act(async () => router.push('/delete-account'));
  await at('/delete-account');

  await act(async () => useAuthStore.getState().logout({ everywhere: true }));
  await at('/login');
  expect(router.canGoBack()).toBe(false);

  getPurgeDate.mockResolvedValue(PURGE_AT);
  await enter();
  await at('/account-deletion');
  expect(screen.getByText('Sua conta será excluída em 30/01/2027')).toBeTruthy();
  expect(router.canGoBack()).toBe(false);
});

it('[TDD-10] exclusão pedida em outro aparelho fecha tudo o que estava aberto', async () => {
  signIn();
  await start();
  await at(HOME);
  await act(async () => router.push('/delete-account'));
  await act(async () => openAccount({ destination: 'deletion', purgeAt: PURGE_AT }));
  await at('/account-deletion');
  expect(router.canGoBack()).toBe(false);
  // Fechar o app aqui e abrir sem internet não pode mostrar os dados salvos
  expect(useCompanyStore.getState().company).toBeNull();
});

it('[TDD-01] com a Home aberta sem internet, a exclusão pedida em outro aparelho aparece quando ela volta', async () => {
  useCompanyStore.getState().setCompany(ready);
  getCompany.mockRejectedValue(new Error('sem rede'));
  signIn();
  await start();
  await at(HOME);
  getCompany.mockResolvedValue(ready);
  getPurgeDate.mockResolvedValue(PURGE_AT);
  await act(async () => jest.advanceTimersByTimeAsync(30000));
  await at('/account-deletion');
});

it('[TDD-10] desistir abre a Home, e sair leva ao login', async () => {
  getPurgeDate.mockResolvedValue(PURGE_AT);
  signIn();
  await start();
  await at('/account-deletion');
  getPurgeDate.mockResolvedValue(null);
  await fireEvent.press(screen.getByLabelText('Cancelar exclusão'));
  await at(HOME);
  expect(router.canGoBack()).toBe(false);
  await act(async () => useAuthStore.getState().logout());
  await at('/login');
});

it.each(['/onboarding', '/delete-account', '/account-deletion', HOME])('[TDD-04] sem sessão, %s leva ao login', async (path) => {
  await start();
  await at('/login');
  await act(async () => router.navigate(path as '/login'));
  await at('/login');
});

it.each([false, true])('[TDD-04] sair logo depois do cadastro leva ao login (pedindo exclusão: %s)', async (isDeleting) => {
  await start();
  await at('/login');
  await act(async () => router.push('/register'));
  await at('/register');
  // O que a tela de cadastro faz quando o Supabase cria a sessão
  await act(async () => {
    signIn();
    closeStackedScreens();
    router.replace('/onboarding');
  });
  await at('/onboarding');
  if (isDeleting) await act(async () => router.push('/delete-account'));
  await act(async () => useAuthStore.getState().logout({ everywhere: isDeleting }));
  await at('/login');
  expect(router.canGoBack()).toBe(false);
});

it('[TDD-10] entrar passando pelo cadastro não deixa voltar da tela de exclusão', async () => {
  getPurgeDate.mockResolvedValue(PURGE_AT);
  await start();
  await at('/login');
  await act(async () => router.push('/register'));
  await act(async () => router.push('/login'));
  await enter();
  await at('/account-deletion');
  expect(router.canGoBack()).toBe(false);
});

it('[TDD-10] busca em andamento não salva a empresa de novo depois de abrir a tela de exclusão', async () => {
  signIn();
  await start();
  await at(HOME);
  let answer: (company: Company) => void = () => undefined;
  getCompany.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  const search = useCompanyStore.getState().fetchCompany();
  await act(async () => openAccount({ destination: 'deletion', purgeAt: PURGE_AT }));
  answer(ready);
  await act(async () => search);
  expect(useCompanyStore.getState().company).toBeNull();
});
