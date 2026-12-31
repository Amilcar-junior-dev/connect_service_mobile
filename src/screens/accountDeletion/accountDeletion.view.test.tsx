import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { AccountPurgingError, accountDeletionService } from '~/services/accountDeletionService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useAuthStore } from '~/store/useAuthStore';
import { useToastStore } from '~/store/useToastStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { AccountDeletionScreen } from './accountDeletion.view';

const cancel = jest.spyOn(accountDeletionService, 'cancelDeletion');
const open = () => renderWithProviders(<AccountDeletionScreen />);
const recover = () => fireEvent.press(screen.getByLabelText('Cancelar exclusão'));

beforeEach(() => {
  jest.clearAllMocks();
  cancel.mockReset().mockResolvedValue(undefined);
  useAuthStore.setState({ token: 'token-a', purgeAt: '2027-01-30T12:00:00-03:00', isSigningOut: false });
  useToastStore.setState({ visible: false });
});

it('[TDD-10] mostra a data e só duas saídas', async () => {
  await open();
  expect(screen.getByText('Sua conta será excluída em 30/01/2027')).toBeTruthy();
  expect(screen.getAllByRole('button')).toHaveLength(2);
  await fireEvent.press(screen.getByLabelText('Sair'));
  expect(useAuthStore.getState().token).toBeNull();
  expect(cancel).not.toHaveBeenCalled();
});

it('[TDD-10] cancelar a exclusão reabre a conta pela entrada', async () => {
  await open();
  await recover();
  expect(router.replace).toHaveBeenCalledWith('/');
  expect(useToastStore.getState()).toMatchObject({ type: 'success', title: 'Conta recuperada' });
});

it.each([
  [new AccountPurgingError('x'), 'Sua conta já está sendo apagada e não pode mais ser recuperada.'],
  [new Error('sem rede'), 'Não foi possível cancelar a exclusão. Tente novamente.'],
])('[TDD-10] recusa explica o motivo e continua na tela (%#)', async (error, description) => {
  cancel.mockRejectedValueOnce(error);
  await open();
  await recover();
  expect(router.replace).not.toHaveBeenCalled();
  expect(useToastStore.getState()).toMatchObject({ visible: true, type: 'error', description });
});

it('[TDD-11] resposta de outra conta é ignorada', async () => {
  let answer = () => {};
  cancel.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await open();
  const pressing = recover();
  bumpAccountVersion();
  answer();
  await pressing;
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(router.replace).not.toHaveBeenCalled();
  expect(useToastStore.getState().visible).toBe(false);
});
