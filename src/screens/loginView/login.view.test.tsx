import { screen } from '@testing-library/react-native';

import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { LoginView } from './login.view';
import useLoginViewModel from './useLoginViewModel';

function LoginScreen() {
  return <LoginView {...useLoginViewModel()} />;
}

it('não mostra entrada com Google ou Apple enquanto elas não existem', async () => {
  await renderWithProviders(<LoginScreen />);
  expect(screen.getByText('Entrar')).toBeTruthy();
  expect(screen.getByText('Criar conta')).toBeTruthy();
  expect(screen.queryByText(/google|apple/i)).toBeNull();
  expect(screen.queryByText('OU')).toBeNull();
});
