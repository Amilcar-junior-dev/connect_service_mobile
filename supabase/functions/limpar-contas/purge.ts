// Regra da limpeza, sem depender do Supabase: assim ela é testada junto com o app.

const PAGE_SIZE = 100;
/** Evita girar para sempre se o serviço de arquivos disser que apagou e não apagar. */
const MAX_BATCHES = 1000;

interface StoredItem {
  name: string;
  /** Nulo quando é uma pasta. */
  id: string | null;
}

export interface PurgeDeps {
  /** Reserva as contas vencidas. Vazio quando não há mais nenhuma. */
  claim: () => Promise<{ user_id: string; company_id: string | null }[]>;
  list: (folder: string, limit: number) => Promise<StoredItem[]>;
  remove: (paths: string[]) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
}

export interface PurgeResult {
  deleted: number;
  failed: number;
}

/** Apaga tudo dentro da pasta. Lista sempre do começo, porque o que foi apagado some da lista. */
async function emptyFolder(folder: string, deps: PurgeDeps): Promise<void> {
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const items = await deps.list(folder, PAGE_SIZE);
    if (items.length === 0) return;
    const files = items.filter((item) => item.id !== null).map((item) => `${folder}/${item.name}`);
    if (files.length > 0) await deps.remove(files);
    for (const item of items) {
      if (item.id === null) await emptyFolder(`${folder}/${item.name}`, deps);
    }
  }
  throw new Error('As imagens continuam na lista depois de apagadas');
}

/** Imagens primeiro, conta depois. Se algo falhar, a conta fica para o dia seguinte. */
export async function purgeAccounts(deps: PurgeDeps): Promise<PurgeResult> {
  const result: PurgeResult = { deleted: 0, failed: 0 };
  for (let accounts = await deps.claim(); accounts.length > 0; accounts = await deps.claim()) {
    for (const account of accounts) {
      try {
        if (account.company_id) await emptyFolder(account.company_id, deps);
        await deps.deleteUser(account.user_id);
        result.deleted += 1;
      } catch {
        result.failed += 1;
      }
    }
  }
  return result;
}
