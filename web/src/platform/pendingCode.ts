// Código do envio em andamento. Fica só nesta aba, sem nome nem telefone.
const memory = new Map<string, string>();
const keyOf = (slug: string) => `agendamento:${slug}`;

/** Cookies bloqueados fazem o armazenamento falhar; a memória cobre enquanto a página está aberta. */
const attempt = <T>(action: () => T): T | null => {
  try {
    return action();
  } catch {
    return null;
  }
};

export const pendingCode = {
  read: (slug: string): string | null =>
    attempt(() => window.sessionStorage.getItem(keyOf(slug))) ?? memory.get(slug) ?? null,
  save(slug: string, code: string): void {
    memory.set(slug, code);
    attempt(() => window.sessionStorage.setItem(keyOf(slug), code));
  },
  clear(slug: string): void {
    memory.delete(slug);
    attempt(() => window.sessionStorage.removeItem(keyOf(slug)));
  },
};
