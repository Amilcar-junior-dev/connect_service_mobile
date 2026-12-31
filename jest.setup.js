import { jest } from '@jest/globals';
import { configure } from '@testing-library/react-native';

// 1. Mock do react-native-mmkv (Simulador em memória RAM para os testes)
const mockStorage = new Map();
jest.mock('react-native-mmkv', () => {
  return {
    createMMKV: jest.fn().mockImplementation(() => ({
      set: jest.fn((key, value) => {
        mockStorage.set(key, String(value));
      }),
      getString: jest.fn((key) => {
        return mockStorage.get(key) ?? undefined;
      }),
      getNumber: jest.fn((key) => {
        const val = mockStorage.get(key);
        return val ? Number(val) : undefined;
      }),
      getBoolean: jest.fn((key) => {
        const val = mockStorage.get(key);
        return val ? val === 'true' : undefined;
      }),
      remove: jest.fn((key) => {
        return mockStorage.delete(key);
      }),
      clearAll: jest.fn(() => {
        return mockStorage.clear();
      }),
    })),
  };
});

// 2. Mock do expo-router (Roteador)
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    navigate: jest.fn(),
    replace: jest.fn(),
    dismissTo: jest.fn(),
    canDismiss: jest.fn(() => false),
    dismissAll: jest.fn(),
    back: jest.fn(),
  },
  Redirect: jest.fn(() => null),
  Stack: { Screen: () => null },
  // Nos testes, a tela renderizada está sempre em foco
  useFocusEffect: (effect) => jest.requireActual('react').useEffect(effect, [effect]),
  useNavigation: () => ({ setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), dispatch: jest.fn() }),
}));

// Mock do expo-linking
jest.mock('expo-linking', () => {
  return {
    useLinkingURL: jest.fn(),
    parse: jest.fn((url) => {
      if (!url) return { queryParams: {} };
      if (url.includes('code=')) {
        const code = url.split('code=')[1].split('&')[0];
        return { queryParams: { code } };
      }
      if (url.includes('access_token=')) {
        const access_token = url.split('access_token=')[1].split('&')[0];
        const refresh_token = url.split('refresh_token=')[1].split('&')[0];
        return { queryParams: { access_token, refresh_token } };
      }
      return { queryParams: {} };
    }),
  };
});

// Avisos no aparelho: sem permissão até o teste dizer o contrário
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: false })),
  setNotificationChannelAsync: jest.fn(async () => null),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  dismissNotificationAsync: jest.fn(async () => undefined),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  useLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  AndroidImportance: { HIGH: 6, DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

// 3. Mock do Cliente Supabase e Helper de Gatilho de Autenticação
const authCallbacks = [];
jest.mock('~/lib/supabase', () => {
  return {
    supabase: {
      auth: {
        getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
        signInWithPassword: jest.fn(),
        signUp: jest.fn(),
        signOut: jest.fn(),
        admin: { signOut: jest.fn(() => Promise.resolve({ error: null })) },
        resetPasswordForEmail: jest.fn(),
        exchangeCodeForSession: jest.fn(),
        setSession: jest.fn(),
        getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
        updateUser: jest.fn(),
        onAuthStateChange: jest.fn().mockImplementation((callback) => {
          authCallbacks.push(callback);
          return {
            data: {
              subscription: {
                unsubscribe: jest.fn(),
              },
            },
          };
        }),
      },
      from: jest.fn(),
    },
    clearStoredSession: jest.fn(),
    hasStoredSession: jest.fn(() => false),
    // Exportamos o array de callbacks para que os arquivos de teste consigam simular eventos
    __triggerAuthStateChange: (event, session) => {
      authCallbacks.forEach((cb) => cb(event, session));
    },
  };
});

// Reseta todos os mocks antes de cada teste
beforeEach(() => {
  mockStorage.clear();
  jest.clearAllMocks();
});

// Com a máquina ocupada, 1 segundo (padrão) pode não bastar para a tela atualizar
configure({ asyncUtilTimeout: 4000 });
