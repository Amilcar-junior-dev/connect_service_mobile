import React from 'react';
import { router } from 'expo-router';
import { act, fireEvent, render } from '@testing-library/react-native';
// @ts-ignore
import { __triggerAuthStateChange, supabase } from '~/lib/supabase';
import '~/store/useAuthStore';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { useBookingInboxStore } from '~/store/useBookingInboxStore';
import { booking } from '~/utils/testing/appointmentFixtures';
import { TopSheet } from './topSheet.view';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0 }) }));

const translateY = { value: 0 } as React.ComponentProps<typeof TopSheet>['translateY'];
const sessionOf = (email: string) => ({ access_token: 'token', user: { email } });
const metadata = (user_metadata: object) =>
  (supabase.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { user_metadata } } });

describe('TopSheet', () => {
  beforeEach(() => metadata({}));

  it('[TDD-05] não mostra nome nem foto da conta anterior', async () => {
    __triggerAuthStateChange('SIGNED_IN', sessionOf('a@example.com'));
    useOnboardingStore.setState({ workplaceName: 'Barbearia da Ana', avatarUrl: 'https://x/ana.jpg' });
    const view = await render(<TopSheet translateY={translateY} />);
    expect(view.getByText('Barbearia da Ana')).toBeTruthy();

    await act(async () => __triggerAuthStateChange('SIGNED_IN', sessionOf('b@example.com')));

    const screen = JSON.stringify(view.toJSON());
    expect(screen).not.toContain('Barbearia da Ana');
    expect(screen).not.toContain('ana.jpg');
  });

  it('[TDD-05] ignora foto gravada como caminho do aparelho', async () => {
    metadata({ full_name: 'Bia', avatar_url: 'file:///foto.jpg' });
    useOnboardingStore.getState().resetOnboarding();
    const view = await render(<TopSheet translateY={translateY} />);
    expect(await view.findByText('Bia')).toBeTruthy();
    expect(JSON.stringify(view.toJSON())).not.toContain('file:///');
  });

  it('[TDD-14] não mostra valores fictícios', async () => {
    const view = await render(<TopSheet translateY={translateY} />);
    expect(JSON.stringify(view.toJSON())).not.toMatch(/580|R\$/);
  });

  it('o olho fica no cabeçalho, junto do sino, esconde os valores e grava a escolha', async () => {
    const view = await render(<TopSheet translateY={translateY} />);
    await fireEvent.press(view.getByLabelText('Esconder valores'));
    expect(view.getByLabelText('Mostrar valores')).toBeTruthy();
    // O pai do sino é o cabeçalho, que não some com o topo recolhido
    expect(view.getByLabelText('Mostrar valores').parent).toBe(view.getByLabelText('Avisos da página').parent);
    await act(async () => useAgendaStore.persist.rehydrate());
    expect(useAgendaStore.getState().isValueHidden).toBe(true);
    await act(async () => useAgendaStore.getState().resetAgenda());
  });

  describe('sino', () => {
    const show = (count: number, seenAt: string | null = null) =>
      useBookingInboxStore.setState({
        entries: Array.from({ length: count }, (_item, index) => ({
          kind: 'created' as const, at: `2027-01-04T09:00:0${index % 10}+00:00`, appointment: { ...booking, id: `a${index}` },
        })),
        seenAt,
      });

    it.each([[3, '3', 'Avisos da página, 3 novos'], [1, '1', 'Avisos da página, 1 novo'], [10, '9+', 'Avisos da página, 10 novos']])(
      '[TDD-10] %i novos', async (count, text, label) => {
        show(count);
        const view = await render(<TopSheet translateY={translateY} />);
        expect(view.getByText(text)).toBeTruthy();
        await fireEvent.press(view.getByLabelText(label));
        expect(router.navigate).toHaveBeenCalledWith('/booking-inbox');
      }
    );

    it('[TDD-10] sem novos, mostra só o ícone', async () => {
      show(3, '2027-01-05T00:00:00+00:00');
      const view = await render(<TopSheet translateY={translateY} />);
      expect(view.getByLabelText('Avisos da página')).toBeTruthy();
      expect(view.queryByText('3')).toBeNull();
      expect(view.queryByText('0')).toBeNull();
    });
  });
});
