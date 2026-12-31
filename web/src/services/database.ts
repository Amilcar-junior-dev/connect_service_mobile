const TIMEOUT_MS = 15_000;

/** Sem resposta que dê para entender: internet, tempo esgotado ou banco fora. */
export class NoAnswerError extends Error {}

/** Chama uma função da página no banco. Recusa é resposta (`ok: false`); aqui só falha o que não teve resposta. */
export async function callDatabase<T extends { ok: boolean }>(name: string, params: Record<string, unknown>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${import.meta.env.EXPO_PUBLIC_SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: import.meta.env.EXPO_PUBLIC_SUPABASE_ANON_KEY },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    if (!response.ok) throw new NoAnswerError(`${name}: ${response.status}`);
    const data: T | null = await response.json();
    if (typeof data?.ok !== 'boolean') throw new NoAnswerError(`${name}: resposta desconhecida`);
    return data;
  } catch (error) {
    throw error instanceof NoAnswerError ? error : new NoAnswerError(`${name}: ${String(error)}`);
  } finally {
    clearTimeout(timer);
  }
}
