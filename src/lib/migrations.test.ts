import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '../..');
const folder = path.join(root, 'supabase/migrations');
const sql = fs
  .readdirSync(folder)
  .filter((file) => file.endsWith('.sql'))
  .sort()
  .map((file) => fs.readFileSync(path.join(folder, file), 'utf8'))
  .join('\n')
  .replace(/--.*$/gm, '');

const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : [full];
  });

const usedTables = [
  ...new Set(
    files(path.join(root, 'src/services'))
      .filter((file) => !file.includes('.test.'))
      .flatMap((file) =>
        [...fs.readFileSync(file, 'utf8').matchAll(/(storage\s*)?\.from\('(\w+)'\)/g)]
          .filter((match) => !match[1])
          .map((match) => match[2])
      )
  ),
];

describe('migrations', () => {
  it('[TDD-15] encontra as tabelas usadas pelo app', () => {
    expect(usedTables).toEqual(expect.arrayContaining(['companies', 'clients', 'services', 'service_categories']));
  });

  it.each([...new Set([...usedTables, 'employees', 'employee_services', 'appointments', 'appointment_services'])])(
    '[TDD-15] %s tem tabela, RLS e regra restrita ao dono',
    (table) => {
      expect(sql).toMatch(new RegExp(`create table if not exists public\\.${table} `));
      expect(sql).toContain(`alter table public.${table} enable row level security`);
      const policies = sql.match(new RegExp(`create policy "[^"]+" on public\\.${table}\\s[^;]+;`, 'g')) ?? [];
      expect(policies).toHaveLength(1);
      expect(sql).toMatch(
        new RegExp(`grant select, insert, update, delete on [^;]*public\\.${table}\\b[^;]*to authenticated`)
      );
      expect(policies[0]).toMatch(/to authenticated[\s\S]+using[\s\S]+with check[\s\S]+auth\.uid\(\)/);
    }
  );

  it('[TDD-15] nenhuma regra libera tudo', () => {
    expect(sql).not.toMatch(/(using|with check)\s*\(\s*true\s*\)/i);
  });
});
