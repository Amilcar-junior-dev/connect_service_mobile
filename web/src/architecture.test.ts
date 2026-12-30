import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = join(process.cwd(), 'src');
const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.startsWith('testing'))
  .map((path) => ({ path, code: readFileSync(join(ROOT, path), 'utf8') }));

const views = files.filter(({ path }) => path.endsWith('.tsx') && path !== 'main.tsx');
const viewModels = files.filter(({ path }) => path.endsWith('.viewModel.ts'));
const problems = (list: typeof files, rule: RegExp) => list.filter(({ code }) => rule.test(code)).map(({ path }) => path);

describe('MVVM', () => {
  it('TDD-33: nenhuma View ou componente fala com o banco nem com armazenamento, endereço ou rede do navegador', () => {
    expect(views.length).toBeGreaterThan(10);
    expect(problems(views, /from '[^']*(services|platform)\//)).toEqual([]);
    expect(problems(views, /\b(fetch|sessionStorage|localStorage|location|history|navigator|XMLHttpRequest|document|window)\b[.(]/)).toEqual([]);
  });

  it('TDD-33: ViewModel não tem tela, e só services fala com o Supabase', () => {
    expect(viewModels.length).toBeGreaterThan(5);
    expect(problems(viewModels, /from '[^']*(components\/|\.view')/)).toEqual([]);
    expect(problems(files.filter(({ path }) => !path.startsWith('services')), /\bfetch\(|SUPABASE_URL}|\/rest\/v1/)).toEqual([]);
  });

  it('todo ViewModel de tela é testado sem renderizar a tela', () => {
    const tests = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
      .filter((file) => /viewModel\.test\.ts$/.test(file))
      .map((file) => readFileSync(join(ROOT, file), 'utf8'))
      .join('\n');
    expect(tests).not.toMatch(/\brender\(|\.view'/);
    const untested = viewModels.filter(({ path }) => path !== 'app.viewModel.ts' && !tests.includes(`/${path.split('/').pop()?.replace('.ts', '')}'`));
    expect(untested.map(({ path }) => path)).toEqual([]);
  });

  it('textos do dono nunca viram código na página', () => {
    expect(problems(files, /dangerouslySetInnerHTML|innerHTML|\beval\(/)).toEqual([]);
  });
});
