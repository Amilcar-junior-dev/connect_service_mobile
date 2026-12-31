import { renderHook, act } from '@testing-library/react-native';
import useLoginViewModel from './useLoginViewModel';
import { supabase } from '~/lib/supabase';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { accountDeletionService } from '~/services/accountDeletionService';
import { companyService } from '~/services/companyService';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { useAuthStore } from '~/store/useAuthStore';
import { useToastStore } from '~/store/useToastStore';

jest.mock('~/services/companyService', () => ({
  companyService: {
    getCompanyByOwner: jest.fn(),
  },
}));

jest.mock('~/services/accountDeletionService', () => ({
  accountDeletionService: { getPurgeDate: jest.fn(async () => null) },
}));

describe('useLoginViewModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useOnboardingStore.getState().resetOnboarding();
  });

  it('deve alternar a visibilidade da senha ao chamar togglePasswordVisibility', async () => {
    const { result } = await renderHook(() => useLoginViewModel());
    expect(result.current.isPasswordVisible).toBe(false);

    await act(async () => {
      result.current.togglePasswordVisibility();
    });
    expect(result.current.isPasswordVisible).toBe(true);

    await act(async () => {
      result.current.togglePasswordVisibility();
    });
    expect(result.current.isPasswordVisible).toBe(false);
  });

  it('deve fazer login com sucesso e navegar para a Home quando a empresa já tem o onboarding concluído', async () => {
    const mockSignIn = supabase.auth.signInWithPassword as jest.Mock;
    mockSignIn.mockResolvedValueOnce({ data: { session: {} }, error: null });
    (companyService.getCompanyByOwner as jest.Mock).mockResolvedValueOnce({ onboarding_completed: true });

    const { result } = await renderHook(() => useLoginViewModel());

    await act(async () => {
      result.current.methods.setValue('email', 'teste@example.com');
      result.current.methods.setValue('password', 'senha123');
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(mockSignIn).toHaveBeenCalledWith({
      email: 'teste@example.com',
      password: 'senha123',
    });
    expect(router.replace).toHaveBeenCalledWith('/(private)/(tabs)/home');
  });

  it('deve navegar para /onboarding quando a empresa ainda não concluiu o onboarding', async () => {
    const mockSignIn = supabase.auth.signInWithPassword as jest.Mock;
    mockSignIn.mockResolvedValueOnce({ data: { session: {} }, error: null });
    (companyService.getCompanyByOwner as jest.Mock).mockResolvedValueOnce(null);

    const { result } = await renderHook(() => useLoginViewModel());

    await act(async () => {
      result.current.methods.setValue('email', 'novo@example.com');
      result.current.methods.setValue('password', 'senha123');
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(router.replace).toHaveBeenCalledWith('/onboarding');
  });

  const signIn = async () => {
    (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValue({ data: { session: {} }, error: null });
    const { result } = await renderHook(() => useLoginViewModel());
    await act(async () => {
      result.current.methods.setValue('email', 'ana@example.com');
      result.current.methods.setValue('password', 'senha123');
    });
    await act(async () => {
      await result.current.onSubmit();
    });
    return result;
  };

  it('[TDD-19] avisa e não navega quando a consulta da empresa falha', async () => {
    (companyService.getCompanyByOwner as jest.Mock).mockRejectedValueOnce(new Error('sem rede'));
    useAuthStore.setState({ token: 'token-a' });
    await signIn();
    expect(useAuthStore.getState().token).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
    expect(useToastStore.getState()).toMatchObject({ visible: true, type: 'error' });
  });

  it.each([
    ['https://cdn/ana.jpg', 'https://cdn/ana.jpg'],
    ['file:///ana.jpg', ''],
  ])('[TDD-20] preenche nome e foto da empresa ao entrar (%s)', async (avatar_url, expected) => {
    (companyService.getCompanyByOwner as jest.Mock).mockResolvedValueOnce({
      onboarding_completed: true,
      first_name: 'Ana',
      company_name: 'Barbearia da Ana',
      avatar_url,
    });
    await signIn();
    expect(useOnboardingStore.getState()).toMatchObject({
      firstName: 'Ana',
      workplaceName: 'Barbearia da Ana',
      avatarUrl: expected,
      isOnboardingCompleted: true,
    });
  });

  it('[TDD-01] com a exclusão pedida, entra só na tela de exclusão', async () => {
    (companyService.getCompanyByOwner as jest.Mock).mockResolvedValueOnce({ onboarding_completed: true });
    jest.mocked(accountDeletionService.getPurgeDate).mockResolvedValueOnce('2027-01-30T12:00:00Z');
    jest.mocked(router.canDismiss).mockReturnValueOnce(true);
    await signIn();
    expect(jest.mocked(router.replace).mock.calls).toEqual([
      ['/account-deletion'],
    ]);
    expect(router.dismissAll).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().purgeAt).toBe('2027-01-30T12:00:00Z');
    useAuthStore.setState({ purgeAt: null });
  });

  it('[TDD-06] não entra enquanto a saída anterior não termina', async () => {
    useAuthStore.setState({ isSigningOut: true });
    const result = await signIn();
    expect(result.current.isLoading).toBe(true);
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    await act(async () => useAuthStore.setState({ isSigningOut: false }));
    expect(result.current.isLoading).toBe(false);
  });

  it('deve exibir um Toast de erro amigável quando a API do Supabase retornar erro', async () => {
    const mockSignIn = supabase.auth.signInWithPassword as jest.Mock;
    mockSignIn.mockResolvedValueOnce({
      data: { session: null },
      error: { message: 'Invalid login credentials' },
    });

    const { result } = await renderHook(() => useLoginViewModel());

    await act(async () => {
      result.current.methods.setValue('email', 'teste@example.com');
      result.current.methods.setValue('password', 'senha-errada');
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(mockSignIn).toHaveBeenCalled();
    const toastState = useToastStore.getState();
    expect(toastState.visible).toBe(true);
    expect(toastState.type).toBe('error');
    expect(toastState.title).toBe('Credenciais Inválidas');
    expect(toastState.description).toContain('E-mail ou senha incorretos');
    expect(router.replace).not.toHaveBeenCalled();
  });
});
