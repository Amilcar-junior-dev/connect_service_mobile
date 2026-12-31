// Roda no Supabase uma vez por dia. Publicar: .sdd/features/conta/publicar-limpeza.md
import { createClient } from 'npm:@supabase/supabase-js@2';

import { purgeAccounts } from './purge.ts';

const secret = Deno.env.get('LIMPEZA_SECRET') ?? '';

/** A chave nova do projeto ou, se ainda não existir, a antiga. */
function adminKey(): string {
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
  return keys.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

Deno.serve(async (request: Request) => {
  if (secret.length < 32 || request.headers.get('x-limpeza-secret') !== secret) {
    return new Response('Não autorizado', { status: 401 });
  }
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', adminKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const bucket = admin.storage.from('company-assets');

  try {
    const result = await purgeAccounts({
      claim: async () => {
        const { data, error } = await admin.rpc('claim_account_purges');
        if (error) throw error;
        return data;
      },
      list: async (folder, limit) => {
        const { data, error } = await bucket.list(folder, { limit });
        if (error) throw error;
        return data;
      },
      remove: async (paths) => {
        const { error } = await bucket.remove(paths);
        if (error) throw error;
      },
      deleteUser: async (userId) => {
        const { error } = await admin.auth.admin.deleteUser(userId);
        if (error) throw error;
      },
    });
    // Só números: o registro do Supabase não deve guardar quem saiu
    return Response.json(result, { status: result.failed > 0 ? 500 : 200 });
  } catch {
    return Response.json({ error: 'A limpeza não terminou' }, { status: 500 });
  }
});
