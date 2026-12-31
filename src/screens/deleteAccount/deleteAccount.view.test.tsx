import { BackHandler } from 'react-native';

import { act, fireEvent, screen } from '@testing-library/react-native';
import dayjs from 'dayjs';
import { router } from 'expo-router';

import { supabase } from '~/lib/supabase';
import type { Company } from '~/models/company.model';
import { accountDeletionService } from '~/services/accountDeletionService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useToastStore } from '~/store/useToastStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { DeleteAccountScreen } from './deleteAccount.view';

jest.mock('~/services/accountDeletionService', () => ({
  accountDeletionService: { countFutureAppointments: jest.fn(), requestDeletion: jest.fn() },
}));

const service = jest.mocked(accountDeletionService);
const inThirtyDays = dayjs().add(30, 'day').format('DD/MM/YYYY');
const isBlocked = () => screen.getByLabelText('Excluir minha conta').props.accessibilityState.disabled;
const type = (text: string) => fireEvent.changeText(screen.getByLabelText('Digite EXCLUIR para confirmar'), text);
const send = () => fireEvent.press(screen.getByLabelText('Excluir minha conta'));
const open = () => renderWithProviders(<DeleteAccountScreen />);

beforeEach(() => {
  jest.clearAllMocks();
  service.countFutureAppointments.mockReset().mockResolvedValue(3);
  service.requestDeletion.mockReset().mockResolvedValue('2027-01-30T12:00:00-03:00');
  useAuthStore.setState({ token: 'token-a', user: { name: 'ana', email: 'ana@example.com' }, isSigningOut: false });
  useCompanyStore.setState({ company: { id: 'company-1', company_name: 'Studio Ana' } as Company });
  useToastStore.setState({ visible: false });
});

it('[TDD-06] mostra a data, o que será apagado e quantos atendimentos serão cancelados', async () => {
  await open();
  expect(screen.getByText(inThirtyDays)).toBeTruthy();
  expect(screen.getByText('3 atendimentos futuros serão cancelados')).toBeTruthy();
  expect(screen.getByText('A página de agendamento sai do ar')).toBeTruthy();
  expect(screen.getByText('Clientes, equipe, serviços e fotos')).toBeTruthy();
  expect(screen.getByText(`Apagados em ${inThirtyDays}.`)).toBeTruthy();
});

it.each([
  [0, null],
  [1, '1 atendimento futuro será cancelado'],
])('[TDD-06] com %s atendimento', async (count, title) => {
  service.countFutureAppointments.mockResolvedValue(count);
  await open();
  if (title) expect(screen.getByText(title)).toBeTruthy();
  else expect(screen.queryByText(/atendimentos? futuros?/)).toBeNull();
});

it('[TDD-06] sem saber quantos serão cancelados, não deixa excluir e permite tentar de novo', async () => {
  service.countFutureAppointments.mockRejectedValueOnce(new Error('sem rede'));
  await open();
  await type('EXCLUIR');
  expect(isBlocked()).toBe(true);
  await fireEvent.press(screen.getByText('Tentar novamente'));
  expect(isBlocked()).toBe(false);
});

it.each([
  ['', true],
  ['exclui', true],
  ['excluir tudo', true],
  ['excluir', false],
  [' Excluir ', false],
])('[TDD-07] "%s" deixa o botão bloqueado: %s', async (text, blocked) => {
  await open();
  await type(text);
  expect(isBlocked()).toBe(blocked);
});

it('[TDD-08] pedido aceito limpa a conta, encerra todos os aparelhos e avisa até quando desistir', async () => {
  await open();
  await type('EXCLUIR');
  await send();
  expect(supabase.auth.admin.signOut).toHaveBeenCalledWith('token-a', 'global');
  expect(useAuthStore.getState()).toMatchObject({ token: null, user: null });
  expect(useCompanyStore.getState().company).toBeNull();
  expect(useToastStore.getState()).toMatchObject({
    type: 'success',
    title: 'Exclusão pedida',
    description: 'Para desistir, entre até 30/01/2027.',
  });
});

it('[TDD-09] falha mantém a conta aberta e permite repetir', async () => {
  service.requestDeletion.mockRejectedValueOnce(new Error('sem rede'));
  await open();
  await type('EXCLUIR');
  await send();
  expect(useAuthStore.getState().token).toBe('token-a');
  expect(useCompanyStore.getState().company).not.toBeNull();
  expect(useToastStore.getState()).toMatchObject({ visible: true, type: 'error' });
  await send();
  expect(useAuthStore.getState().token).toBeNull();
});

it('[TDD-09] dois toques enviam uma vez, e não dá para sair durante o envio', async () => {
  let answer = (_date: string) => {};
  service.requestDeletion.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await open();
  await type('EXCLUIR');
  const { onClick } = screen.getByLabelText('Excluir minha conta').props;
  await act(async () => {
    onClick({ stopPropagation: () => undefined });
    onClick({ stopPropagation: () => undefined });
  });
  expect(service.requestDeletion).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByLabelText('Voltar'));
  await fireEvent.press(screen.getByLabelText('Manter conta'));
  expect(router.back).not.toHaveBeenCalled();
  await act(async () => answer('2027-01-30T12:00:00-03:00'));
});

it('[TDD-06] "Manter conta" volta sem pedir nada', async () => {
  await open();
  await fireEvent.press(screen.getByLabelText('Manter conta'));
  expect(router.back).toHaveBeenCalledTimes(1);
  expect(service.requestDeletion).not.toHaveBeenCalled();
});

it('[TDD-06] avisa dos cancelamentos mesmo sem a empresa salva neste aparelho', async () => {
  useCompanyStore.setState({ company: null });
  await open();
  expect(screen.getByText('3 atendimentos futuros serão cancelados')).toBeTruthy();
});

it('[TDD-09] depois de uma falha, "Manter conta" confere a conta: o pedido pode ter sido gravado', async () => {
  service.requestDeletion.mockRejectedValueOnce(new Error('resposta perdida'));
  await open();
  await type('EXCLUIR');
  await send();
  await fireEvent.press(screen.getByLabelText('Manter conta'));
  expect(router.back).not.toHaveBeenCalled();
  expect(router.replace).toHaveBeenCalledWith('/');
});

it('[TDD-09] depois de uma falha, o botão do Android também confere a conta', async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  service.requestDeletion.mockRejectedValueOnce(new Error('resposta perdida'));
  await open();
  expect(listen).not.toHaveBeenCalled();
  await type('EXCLUIR');
  await send();
  const [, goBack] = listen.mock.calls.at(-1) ?? [];
  await act(async () => {
    expect(goBack?.()).toBe(true);
  });
  expect(router.replace).toHaveBeenCalledWith('/');
  listen.mockRestore();
});

it('[TDD-11] resposta da exclusão de outra conta não encerra a sessão atual', async () => {
  let answer = (_date: string) => {};
  service.requestDeletion.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await open();
  await type('EXCLUIR');
  const { onClick } = screen.getByLabelText('Excluir minha conta').props;
  await act(async () => onClick({ stopPropagation: () => undefined }));
  bumpAccountVersion();
  await act(async () => answer('2027-01-30T12:00:00-03:00'));
  expect(useAuthStore.getState().token).toBe('token-a');
  expect(useToastStore.getState().visible).toBe(false);
});

it('[TDD-11] contagem de outra conta não libera a exclusão', async () => {
  let answer = (_count: number) => {};
  service.countFutureAppointments.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await open();
  await type('EXCLUIR');
  bumpAccountVersion();
  await act(async () => answer(0));
  expect(isBlocked()).toBe(true);
});
