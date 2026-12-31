import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, AlertButton } from 'react-native';

import { router } from 'expo-router';

import { companyService } from '~/services/companyService';
import { useAuthStore } from '~/store/useAuthStore';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { OnboardingView } from './onboarding.view';

jest.mock('expo-image-picker', () => ({}));
jest.mock('~/services/companyService', () => ({
  companyService: { createCompany: jest.fn(), getCompanyByOwner: jest.fn(async () => null) },
}));
jest.mock('~/services/accountDeletionService', () => ({
  accountDeletionService: { getPurgeDate: jest.fn(async () => null) },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null } }));

const validHours = useOnboardingStore.getState().operatingHours;

it('[TDD-34] avisa que o intervalo fica em Mais e não oferece o campo', async () => {
  const { operatingHours } = useOnboardingStore.getState();
  useOnboardingStore.setState({
    currentStep: 4,
    operatingHours: { ...operatingHours, segunda: { ...operatingHours.segunda, startHours: 20 } },
  });
  await renderWithProviders(<OnboardingView />);
  expect(screen.getByText('Você pode adicionar o intervalo de almoço depois, em Mais.')).toBeTruthy();
  expect(screen.queryByText(/adicionar intervalo/i)).toBeNull();
  // O erro aparece no próprio dia
  expect(screen.getByText('O início precisa ser antes do fim')).toBeTruthy();
});

it('[TDD-38] não deixa voltar nem editar enquanto salva', async () => {
  jest.mocked(companyService.createCompany).mockReturnValue(new Promise(() => undefined));
  useOnboardingStore.setState({ currentStep: 4, operatingHours: validHours });
  await renderWithProviders(<OnboardingView />);
  expect(screen.getByTestId('onboarding-steps').props.pointerEvents).toBe('auto');
  await fireEvent.press(screen.getByText(/concluir/i));
  await waitFor(() => expect(screen.getByTestId('onboarding-steps').props.pointerEvents).toBe('none'));
  await fireEvent.press(screen.getByLabelText('Voltar'));
  expect(useOnboardingStore.getState().currentStep).toBe(4);
});

it('[TDD-04] "Sair" limpa a conta ou leva à exclusão, e desistir não muda nada', async () => {
  let answer = '';
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons?: AlertButton[]) => {
    buttons?.find((button) => button.text === answer)?.onPress?.();
  });
  const choose = async (text: string) => {
    answer = text;
    await fireEvent.press(screen.getByText('Sair'));
  };
  useAuthStore.setState({ token: 'token-a' });
  useOnboardingStore.setState({ currentStep: 3, workplaceName: 'Studio Ana' });
  await renderWithProviders(<OnboardingView />);

  await choose('Cancelar');
  expect(router.push).not.toHaveBeenCalled();
  expect(useAuthStore.getState().token).toBe('token-a');
  await choose('Excluir minha conta');
  expect(router.push).toHaveBeenCalledWith('/delete-account');
  expect(useAuthStore.getState().token).toBe('token-a');
  await choose('Sair');
  expect(router.push).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState().token).toBeNull();
  expect(useOnboardingStore.getState()).toMatchObject({ currentStep: 1, workplaceName: '' });
});
