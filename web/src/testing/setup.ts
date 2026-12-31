import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

beforeEach(() => {
  // 07/01/2030, segunda-feira, 14:20 em Brasília: o mesmo "agora" das respostas em banco.json
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2030-01-07T17:20:00Z') });
  window.sessionStorage.clear();
  // Nos navegadores novos, rolar devolve uma Promise: um efeito que a repasse derruba a página
  window.scrollTo = vi.fn(() => Promise.resolve()) as never;
  Element.prototype.scrollIntoView = vi.fn(() => Promise.resolve()) as never;
  document.title = '';
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
