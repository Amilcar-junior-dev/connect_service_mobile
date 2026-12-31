import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  root: here('.'),
  plugins: [react()],
  // O mesmo .env do app, mas só estas duas variáveis entram no site
  envDir: here('..'),
  envPrefix: ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'],
  resolve: { alias: { '~': here('./src'), '@app': here('../src/utils') } },
  server: { port: 5180, strictPort: true, fs: { allow: [here('.'), here('../src/utils')] } },
  build: { target: ['safari15', 'chrome100'], cssTarget: ['safari15', 'chrome100'] },
  test: {
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'http://localhost/' } },
    setupFiles: ['./src/testing/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    testTimeout: 20000,
    restoreMocks: true,
    // Teste sem nenhuma verificação reprova
    expect: { requireAssertions: true },
    env: {
      TZ: 'America/Sao_Paulo',
      EXPO_PUBLIC_SUPABASE_URL: 'https://banco.teste',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: 'chave-publica-de-teste',
    },
  },
});
