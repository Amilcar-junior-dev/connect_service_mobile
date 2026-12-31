import { purgeAccounts } from './purge';

/** Arquivos e contas em memória, com o mesmo formato do Supabase. */
function fakeProject(files: string[], accounts: { user_id: string; company_id: string | null }[]) {
  const stored = new Set(files);
  const steps: string[] = [];
  const queue = [accounts];
  return {
    stored,
    steps,
    deps: {
      claim: jest.fn(async () => queue.shift() ?? []),
      list: jest.fn(async (folder: string, limit: number) => {
        const inside = [...stored].filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1));
        const names = new Map(inside.map((path) => [path.split('/')[0], path.includes('/') ? null : path]));
        return [...names].slice(0, limit).map(([name, id]) => ({ name, id }));
      }),
      remove: jest.fn(async (paths: string[]) => {
        steps.push(`imagens ${paths[0].split('/')[0]}`);
        paths.forEach((path) => stored.delete(path));
      }),
      deleteUser: jest.fn(async (id: string) => {
        steps.push(`conta ${id}`);
      }),
    },
  };
}

const many = Array.from({ length: 250 }, (_, index) => `emp-a/employees/${index}.jpg`);

describe('limpeza das contas', () => {
  it('[TDD-12] apaga as imagens em lotes e só depois a conta, sem tocar em outra empresa', async () => {
    const project = fakeProject([...many, 'emp-a/branding/logo.jpg', 'emp-b/branding/logo.jpg'], [
      { user_id: 'dono-a', company_id: 'emp-a' },
    ]);
    await expect(purgeAccounts(project.deps)).resolves.toEqual({ deleted: 1, failed: 0 });
    expect([...project.stored]).toEqual(['emp-b/branding/logo.jpg']);
    expect(Math.max(...project.deps.remove.mock.calls.map(([paths]) => paths.length))).toBe(100);
    expect(project.steps.at(-1)).toBe('conta dono-a');
    expect(project.steps.filter((step) => step.startsWith('conta'))).toHaveLength(1);
  });

  it('[TDD-12] falha nas imagens mantém a conta e continua com as outras', async () => {
    const project = fakeProject(['emp-a/profile/1.jpg', 'emp-b/profile/1.jpg'], [
      { user_id: 'dono-a', company_id: 'emp-a' },
      { user_id: 'dono-b', company_id: 'emp-b' },
    ]);
    project.deps.remove.mockRejectedValueOnce(new Error('sem resposta'));
    await expect(purgeAccounts(project.deps)).resolves.toEqual({ deleted: 1, failed: 1 });
    expect(project.deps.deleteUser.mock.calls).toEqual([['dono-b']]);
  });

  it('[TDD-12] imagem que não some da lista não apaga a conta nem trava', async () => {
    const project = fakeProject(['emp-a/profile/1.jpg'], [{ user_id: 'dono-a', company_id: 'emp-a' }]);
    project.deps.remove.mockResolvedValue(undefined);
    await expect(purgeAccounts(project.deps)).resolves.toEqual({ deleted: 0, failed: 1 });
    expect(project.deps.deleteUser).not.toHaveBeenCalled();
  });

  it('[TDD-12] conta sem empresa não procura imagens', async () => {
    const project = fakeProject([], [{ user_id: 'dono-c', company_id: null }]);
    await expect(purgeAccounts(project.deps)).resolves.toEqual({ deleted: 1, failed: 0 });
    expect(project.deps.list).not.toHaveBeenCalled();
  });
});
