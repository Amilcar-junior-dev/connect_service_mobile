import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { createMMKV } from 'react-native-mmkv';
import { Database } from '~/types/database.types';

// Inicializa uma instância dedicada do MMKV para persistência da autenticação do Supabase
const storage = createMMKV({ id: 'supabase-auth-storage' });

// Cria um adaptador customizado de armazenamento que atende aos requisitos do Supabase Client
const supabaseStorage = {
  getItem: (key: string): string | null => {
    const value = storage.getString(key);
    return value ?? null;
  },
  setItem: (key: string, value: string): void => {
    storage.set(key, value);
  },
  removeItem: (key: string): void => {
    storage.remove(key);
  },
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** Apaga a sessão salva no aparelho sem depender da internet. */
export const clearStoredSession = (): void => storage.clearAll();

/** Há sessão salva, mesmo que ainda não tenha sido possível renová-la. */
export const hasStoredSession = (): boolean => storage.getAllKeys().length > 0;

// Cliente Supabase 100% Typesafe agindo como Query Builder Nativo
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: supabaseStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
