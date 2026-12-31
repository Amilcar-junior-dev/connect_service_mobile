import { useAuthStore } from './useAuthStore';
import { clearStoredSession, hasStoredSession, supabase } from '~/lib/supabase';
// @ts-ignore
import { __triggerAuthStateChange } from '~/lib/supabase';
import { act } from '@testing-library/react-native';
import { Service } from '~/models/service.model';
import { clientService } from '~/services/clientService';
import { useAppointmentStore } from './useAppointmentStore';
import { useClientStore } from './useClientStore';
import { useEmployeeStore } from './useEmployeeStore';
import { useModalStore } from './useModalStore';
import { useOnboardingStore } from './useOnboardingStore';
import { useToastStore } from './useToastStore';
import { useServiceStore } from './useServiceStore';

describe('useAuthStore', () => {
  beforeEach(async () => {
    await act(async () => {
      useAuthStore.getState().setToken(null);
      useAuthStore.getState().setUser(null);
    });
  });

  it('deve inicializar com estado nulo', () => {
    const state = useAuthStore.getState();
    expect(state.token).toBeNull();
    expect(state.user).toBeNull();
  });

  it('deve atualizar o token ao chamar setToken', async () => {
    await act(async () => {
      useAuthStore.getState().setToken('novo-token');
    });
    expect(useAuthStore.getState().token).toBe('novo-token');
  });

  it('deve atualizar o usuário ao chamar setUser', async () => {
    const user = { name: 'João', email: 'joao@example.com' };
    await act(async () => {
      useAuthStore.getState().setUser(user);
    });
    expect(useAuthStore.getState().user).toEqual(user);
  });

  it('deve limpar os dados e deslogar do Supabase ao chamar logout', async () => {
    await act(async () => {
      useAuthStore.getState().setToken('token-ativo');
      useAuthStore.getState().setUser({ name: 'João', email: 'joao@example.com' });
    });

    await act(async () => {
      await useAuthStore.getState().logout();
    });

    expect(supabase.auth.admin.signOut).toHaveBeenCalledWith('token-ativo', 'local');
    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('deve sincronizar o estado quando o Supabase disparar SIGNED_IN', async () => {
    const mockSession = {
      access_token: 'supabase-jwt-token',
      user: {
        email: 'maria@example.com',
      },
    };

    await act(async () => {
      __triggerAuthStateChange('SIGNED_IN', mockSession);
    });

    expect(useAuthStore.getState().token).toBe('supabase-jwt-token');
    expect(useAuthStore.getState().user).toEqual({
      name: 'maria',
      email: 'maria@example.com',
    });
  });

  it('deve limpar o estado quando o Supabase disparar SIGNED_OUT', async () => {
    await act(async () => {
      useAuthStore.getState().setToken('token');
      useAuthStore.getState().setUser({ name: 'Maria', email: 'maria@example.com' });
    });

    await act(async () => {
      __triggerAuthStateChange('SIGNED_OUT', null);
    });

    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
  });

  describe('saída', () => {
    const revoke = supabase.auth.admin.signOut as jest.Mock;

    beforeEach(() => {
      jest.useFakeTimers();
      revoke.mockResolvedValue({ error: null });
      useAuthStore.setState({ token: 'token-a', user: { name: 'a', email: 'a@example.com' } });
    });
    afterEach(() => jest.useRealTimers());

    it('[TDD-06] limpa na hora e segura o login até o Supabase responder', async () => {
      let finish = (_value: object) => {};
      revoke.mockReturnValue(new Promise((resolve) => (finish = resolve)));

      const leaving = useAuthStore.getState().logout();

      expect(useAuthStore.getState()).toMatchObject({ token: null, user: null, isSigningOut: true });
      expect(clearStoredSession).toHaveBeenCalledTimes(1);
      expect(revoke).toHaveBeenCalledWith('token-a', 'local');
      finish({ error: null });
      await leaving;
      expect(useAuthStore.getState().isSigningOut).toBe(false);
    });

    it('[TDD-07] libera o login depois de 5 segundos sem resposta', async () => {
      revoke.mockReturnValue(new Promise(() => {}));
      const leaving = useAuthStore.getState().logout();
      await jest.advanceTimersByTimeAsync(4900);
      expect(useAuthStore.getState().isSigningOut).toBe(true);
      await jest.advanceTimersByTimeAsync(200);
      await leaving;
      expect(useAuthStore.getState().isSigningOut).toBe(false);
    });

    it('[TDD-08] saída de todos os aparelhos espera mais, para não derrubar quem entrar depois', async () => {
      revoke.mockReturnValue(new Promise(() => {}));
      const leaving = useAuthStore.getState().logout({ everywhere: true });
      expect(revoke).toHaveBeenCalledWith('token-a', 'global');
      await jest.advanceTimersByTimeAsync(19900);
      expect(useAuthStore.getState().isSigningOut).toBe(true);
      await jest.advanceTimersByTimeAsync(200);
      await leaving;
      expect(useAuthStore.getState().isSigningOut).toBe(false);
    });

    it('[TDD-08] conclui a saída sem internet', async () => {
      revoke.mockRejectedValue(new Error('sem rede'));
      await useAuthStore.getState().logout();
      expect(clearStoredSession).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState()).toMatchObject({ token: null, isSigningOut: false });
    });

    it('[TDD-06] ignora um segundo pedido de saída', async () => {
      await Promise.all([useAuthStore.getState().logout(), useAuthStore.getState().logout()]);
      expect(revoke).toHaveBeenCalledTimes(1);
    });

    it('[TDD-22] nunca usa a saída que apagaria a sessão de quem entrou depois', async () => {
      await useAuthStore.getState().logout();
      expect(supabase.auth.signOut).not.toHaveBeenCalled();
    });
  });

  describe('dados da conta no aparelho', () => {
    const client = { id: '1', name: 'Ana', phone: '11911111111' };
    const service = { id: 's1', service_name: 'Corte' } as Service;
    const sessionOf = (email: string) => ({ access_token: 'token', user: { email } });
    const stored = () => [useClientStore.getState().clients.length, useServiceStore.getState().services.length];

    beforeEach(() => {
      __triggerAuthStateChange('SIGNED_IN', sessionOf('a@example.com'));
      useClientStore.setState({ clients: [client] });
      useServiceStore.setState({ services: [service] });
    });

    it('[TDD-24] apaga clientes e serviços no logout', () => {
      useAuthStore.getState().logout();
      expect(stored()).toEqual([0, 0]);
    });

    it('[TDD-24] apaga clientes e serviços quando a sessão termina', () => {
      __triggerAuthStateChange('SIGNED_OUT', null);
      expect(stored()).toEqual([0, 0]);
    });

    it('[TDD-23] abrir sem internet mantém a conta e os dados do aparelho', () => {
      (hasStoredSession as jest.Mock).mockReturnValueOnce(true);
      useAuthStore.setState({ token: 'token-a', user: { name: 'a', email: 'a@example.com' } });
      useAppointmentStore.setState({ openUntilToday: [{ id: '1' } as never] });
      __triggerAuthStateChange('INITIAL_SESSION', null);
      expect(useAuthStore.getState().token).toBe('token-a');
      expect(useAppointmentStore.getState().openUntilToday).toHaveLength(1);
    });

    it('[TDD-26] avisa quando a sessão termina sem a pessoa pedir', () => {
      useToastStore.setState({ description: '' });
      useAuthStore.setState({ token: 'token-a' });
      __triggerAuthStateChange('SIGNED_OUT', null);
      expect(useToastStore.getState().description).toBe('Sua sessão terminou. Entre novamente.');
    });

    it('[TDD-23] abrir sem sessão salva limpa o aparelho', () => {
      useAuthStore.setState({ token: 'token-a' });
      useAppointmentStore.setState({ openUntilToday: [{ id: '1' } as never] });
      __triggerAuthStateChange('INITIAL_SESSION', null);
      expect(useAuthStore.getState().token).toBeNull();
      expect(useAppointmentStore.getState().openUntilToday).toEqual([]);
    });

    it.each([
      ['sair', () => useAuthStore.getState().logout()],
      ['a sessão terminar', () => __triggerAuthStateChange('SIGNED_OUT', null)],
      ['outra conta entrar', () => __triggerAuthStateChange('SIGNED_IN', sessionOf('b@example.com'))],
    ])('[TDD-04] apaga agenda, equipe e configuração inicial ao %s', (_name, change) => {
      useAppointmentStore.setState({ openUntilToday: [{ id: '1' } as never] });
      useEmployeeStore.setState({ employees: [{ id: '1', name: 'Léo' } as never], isFresh: true });
      useOnboardingStore.setState({ firstName: 'Ana', avatarUrl: 'https://x/a.jpg', isOnboardingCompleted: true });
      change();
      expect(useAppointmentStore.getState().openUntilToday).toEqual([]);
      expect(useEmployeeStore.getState()).toMatchObject({ employees: [], isFresh: false });
      expect(useOnboardingStore.getState()).toMatchObject({
        firstName: '',
        avatarUrl: '',
        isOnboardingCompleted: false,
      });
    });

    it('[TDD-47] fecha a modal com dados do cliente quando a sessão termina', () => {
      useModalStore.getState().openModal('CLIENT_PROFILE', { client });
      __triggerAuthStateChange('SIGNED_OUT', null);
      expect(useModalStore.getState()).toMatchObject({ activeModal: null, modalData: null });
    });

    it('[TDD-25] apaga os dados da conta anterior quando outra conta entra', () => {
      useAuthStore.setState({ purgeAt: '2027-01-30T12:00:00Z' });
      __triggerAuthStateChange('SIGNED_IN', sessionOf('b@example.com'));
      expect(stored()).toEqual([0, 0]);
      expect(useAuthStore.getState().purgeAt).toBeNull();
    });

    it('[TDD-25] mantém os dados quando a mesma conta renova a sessão', () => {
      __triggerAuthStateChange('TOKEN_REFRESHED', sessionOf('a@example.com'));
      expect(stored()).toEqual([1, 1]);
    });

    it.each(['sucesso', 'erro'])('[TDD-23] ignora a busca da conta anterior que termina com %s', async (outcome) => {
      let finish = () => {};
      jest.spyOn(clientService, 'fetchClients').mockImplementation(
        () =>
          new Promise((resolve, reject) => {
            finish = () => (outcome === 'sucesso' ? resolve([client]) : reject(new Error('sem rede')));
          })
      );

      const request = useClientStore.getState().fetchClients();
      __triggerAuthStateChange('SIGNED_IN', sessionOf('b@example.com'));
      finish();
      await request;

      expect(useClientStore.getState()).toMatchObject({ clients: [], hasLoadError: false });
    });
  });
});
