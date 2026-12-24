import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { companyService } from '~/services/companyService';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { OnboardingView } from './onboarding.view';

jest.mock('expo-image-picker', () => ({}));
jest.mock('~/services/companyService', () => ({ companyService: { createCompany: jest.fn() } }));
jest.mock('expo-router', () => ({ router: {}, Stack: { Screen: () => null } }));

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
