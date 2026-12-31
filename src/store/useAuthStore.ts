import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { bumpAccountVersion } from './accountVersion';
import { discardDraft } from './draftReminder';
import { mmkvStorage } from './mmkvStorage';
import { useAgendaStore } from './useAgendaStore';
import { useAppointmentStore } from './useAppointmentStore';
import { useBookingInboxStore } from './useBookingInboxStore';
import { useClientStore } from './useClientStore';
import { useCompanyStore } from './useCompanyStore';
import { useEmployeeStore } from './useEmployeeStore';
import { useModalStore } from './useModalStore';
import { useOnboardingStore } from './useOnboardingStore';
import { useServiceStore } from './useServiceStore';
import { useTeamReviewStore } from './useTeamReviewStore';
import { toast } from './useToastStore';
import { reminderService } from '~/services/reminderService';
import { clearStoredSession, hasStoredSession, supabase } from '~/lib/supabase';

const SIGN_OUT_LIMIT_MS = 5000;
/** A saída de todos os aparelhos também derrubaria quem entrasse antes de ela chegar: espera mais. */
const SIGN_OUT_EVERYWHERE_LIMIT_MS = 20000;

export interface User {
  name: string;
  email: string;
}

interface AuthState {
  token: string | null;
  user: User | null;
  /** Quando a conta será apagada. Com data, só a tela de exclusão fica disponível. */
  purgeAt: string | null;
  /** Login e cadastro esperam a saída anterior terminar. */
  isSigningOut: boolean;
  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  setPurgeAt: (purgeAt: string | null) => void;
  /** Com `everywhere`, encerra a sessão também nos outros aparelhos. */
  logout: (options?: { everywhere?: boolean }) => Promise<void>;
}

function clearAccountData() {
  bumpAccountVersion();
  useClientStore.getState().clearClients();
  useCompanyStore.getState().clearCompany();
  useServiceStore.getState().clearServices();
  useAppointmentStore.getState().clearAppointments();
  useBookingInboxStore.getState().clearInbox();
  useAgendaStore.getState().resetAgenda();
  useEmployeeStore.getState().clearEmployees();
  useTeamReviewStore.getState().clearReviews();
  useOnboardingStore.getState().resetOnboarding();
  useModalStore.getState().closeModal();
  discardDraft();
  // Os avisos trazem nomes de clientes
  reminderService.clear().catch(() => undefined);
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      purgeAt: null,
      isSigningOut: false,
      setToken: (token) => set({ token }),
      setUser: (user) => set({ user }),
      setPurgeAt: (purgeAt) => set({ purgeAt }),
      logout: async ({ everywhere = false } = {}) => {
        const { token, isSigningOut } = get();
        if (isSigningOut) return;

        set({ token: null, user: null, purgeAt: null, isSigningOut: true });
        clearAccountData();
        clearStoredSession();

        // Não usar supabase.auth.signOut(): se demorar, ele encerra a sessão de quem entrou depois.
        // A revogação abaixo vale só para a conta deste token.
        const leaving = token
          ? supabase.auth.admin.signOut(token, everywhere ? 'global' : 'local').catch(() => undefined)
          : Promise.resolve();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const limit = new Promise((resolve) => {
          timer = setTimeout(resolve, everywhere ? SIGN_OUT_EVERYWHERE_LIMIT_MS : SIGN_OUT_LIMIT_MS);
        });
        await Promise.race([leaving, limit]);
        clearTimeout(timer);
        set({ isSigningOut: false });
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: ({ token, user }) => ({ token, user }),
    }
  )
);

// Escuta mudanças de autenticação no Supabase e atualiza o estado global reativamente
supabase.auth.onAuthStateChange((event, session) => {
  if (session) {
    const email = session.user.email ?? '';
    if (useAuthStore.getState().user?.email !== email) {
      clearAccountData();
      useAuthStore.getState().setPurgeAt(null);
    }
    useAuthStore.getState().setToken(session.access_token);
    useAuthStore.getState().setUser({
      name: session.user.email?.split('@')[0] ?? 'Usuário',
      email,
    });
  } else {
    // Sem internet, a sessão vencida não é renovada e chega vazia: isso não é uma saída
    if (event === 'INITIAL_SESSION' && hasStoredSession()) return;
    // Sair pelo app não passa por aqui: com conta ativa, foi o servidor que encerrou
    if (useAuthStore.getState().token) toast.error('Sua sessão terminou. Entre novamente.');
    clearAccountData();
    useAuthStore.getState().setToken(null);
    useAuthStore.getState().setUser(null);
    useAuthStore.getState().setPurgeAt(null);
  }
});
