import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { App } from '~/App.view';

export function openPage(path: string) {
  window.history.replaceState(null, '', path);
  const user = userEvent.setup();
  return { user, ...render(<App />) };
}

type User = ReturnType<typeof openPage>['user'];

export const heading = (name: string | RegExp) => screen.findByRole('heading', { name });
/** O botão principal aparece na barra do celular e no resumo do computador. */
export const mainButton = (name: string) => screen.getAllByRole<HTMLButtonElement>('button', { name })[0];

export async function goToSchedule(user: User, services: RegExp[] = [/^Corte/]) {
  await heading('Escolha os serviços');
  for (const name of services) {
    if (!screen.queryByRole('button', { name })) {
      const closed = screen.getAllByRole('button', { expanded: false });
      for (const category of closed) {
        await user.click(category);
        if (screen.queryByRole('button', { name })) break;
      }
    }
    await user.click(screen.getByRole('button', { name }));
  }
  await user.click(mainButton('Escolher horário'));
  await waitFor(() => expectNoLoading());
}

export function expectNoLoading() {
  if (screen.queryByText('Carregando horários...')) throw new Error('ainda carregando');
}

export async function goToDetails(user: User, day = 'terça-feira, 8 de janeiro', time = '10:00') {
  await goToSchedule(user);
  await user.click(await screen.findByRole('button', { name: day }));
  await user.click(screen.getByRole('button', { name: time }));
  await user.click(mainButton('Continuar'));
  await screen.findByLabelText('Nome');
}

export async function fillDetails(user: User) {
  await user.type(screen.getByLabelText('Nome'), 'Ana Lima');
  await user.type(screen.getByLabelText('Celular'), '11955550142');
  await user.click(screen.getByRole('button', { name: 'Pix' }));
}

export const summaryText = () => within(screen.getByRole('complementary', { name: 'Resumo' })).getByText('Serviços').closest('dl')?.textContent ?? '';
