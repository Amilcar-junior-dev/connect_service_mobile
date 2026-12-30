#!/usr/bin/env node
// Travas do harness. Uso:
//   node scripts/verify.mjs                      verifica a pasta de trabalho
//   node scripts/verify.mjs --feature <nome>     exige também todas as provas da feature
//   node scripts/verify.mjs --commit <sha>       verifica um commit isolado, sem as mudanças locais
//   node scripts/verify.mjs --update-baseline    reduz o legado já corrigido (nunca aumenta)
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = path.join(ROOT, 'scripts/verify-baseline.json');
const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const value = args[i + 1];
  if (!value || value.startsWith('--')) {
    console.error(`Informe um valor para ${name}.`);
    process.exit(2);
  }
  return value;
};
const known = ['--feature', '--commit', '--update-baseline'];
const unknown = args.filter((a) => a.startsWith('--') && !known.includes(a));
if (unknown.length) {
  console.error(`Opção desconhecida: ${unknown.join(', ')}`);
  process.exit(2);
}

const commit = option('--commit');
if (commit) process.exit(verifyCommit(commit));

const feature = option('--feature');
const updateBaseline = args.includes('--update-baseline');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const exists = (file) => fs.existsSync(path.join(ROOT, file));
const walk = (dir, skip = []) =>
  !exists(dir)
    ? []
    : fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
        const p = `${dir}/${e.name}`;
        if (skip.includes(p)) return [];
        return e.isDirectory() ? walk(p, skip) : [p];
      });

const failures = [];
const notes = [];
const fail = (check, message) => failures.push({ check, message });

// Problemas que podem existir no legado: chave -> quantidade
const found = {};
const count = (key, detail) => {
  found[key] ??= { total: 0, details: [] };
  found[key].total += 1;
  found[key].details.push(detail);
};

// Projetos do repositório: o app na raiz e o site em web/, cada um com as próprias dependências
const WEB = 'web';
const SOURCES = ['src', `${WEB}/src`];

function run(bin, params, project = '.') {
  return new Promise((resolve) => {
    const cwd = path.join(ROOT, project);
    const cli = path.join(cwd, 'node_modules', bin);
    const child = spawn(process.execPath, [cli, ...params], {
      cwd,
      env: { ...process.env, CI: '1', FORCE_COLOR: '0' },
    });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', (e) => resolve({ code: 1, output: String(e) }));
    child.on('close', (code) => resolve({ code: code ?? 1, output }));
  });
}
const tail = (text, n = 25) => text.trim().split('\n').slice(-n).join('\n');

async function checkTypes() {
  const { code, output } = await run('typescript/bin/tsc', ['--noEmit']);
  if (code !== 0) fail('TypeScript', tail(output));
}

// Site: os tipos e a geração final, em pasta temporária
async function checkSite() {
  const types = await run('typescript/bin/tsc', ['--noEmit'], WEB);
  if (types.code !== 0) fail('Site', tail(types.output));
  const build = await run('vite/bin/vite.js', ['build', '--outDir', path.join(tmp, 'site'), '--emptyOutDir'], WEB);
  if (build.code !== 0) fail('Site', tail(build.output));
}

const WATCHED_WARNINGS = ['no-console', '@typescript-eslint/no-explicit-any', 'no-restricted-syntax'];
async function checkLint() {
  const out = path.join(tmp, 'eslint.json');
  const { output } = await run('eslint/bin/eslint.js', [...SOURCES.filter(exists), '--format', 'json', '--output-file', out]);
  if (!fs.existsSync(out)) return fail('ESLint', `Não foi possível executar.\n${tail(output)}`);
  for (const result of JSON.parse(fs.readFileSync(out, 'utf8'))) {
    const file = path.relative(ROOT, result.filePath).split(path.sep).join('/');
    for (const m of result.messages) {
      if (m.severity === 2 || WATCHED_WARNINGS.includes(m.ruleId)) {
        count(`lint|${file}|${m.ruleId}`, `${file}:${m.line} ${m.message.split('\n')[0]}`);
      }
    }
  }
}

const passedTests = new Map(); // arquivo -> títulos que passaram
async function checkAppTests() {
  const out = path.join(tmp, 'jest.json');
  readTests({ name: 'app', out, ...(await run('jest/bin/jest.js', ['--ci', '--silent', '--json', `--outputFile=${out}`])) });
}

// No Vitest, teste sem verificação reprova pela opção requireAssertions
async function checkSiteTests() {
  const out = path.join(tmp, 'vitest.json');
  const config = read(`${WEB}/vite.config.ts`);
  if (!/requireAssertions:\s*true/.test(config)) fail('Testes', `${WEB}/vite.config.ts: requireAssertions precisa ficar ligado`);
  readTests({ name: 'site', out, ...(await run('vitest/vitest.mjs', ['run', '--reporter=json', `--outputFile=${out}`], WEB)) });
}

function readTests({ name, out, code, output }) {
  const before = failures.length;
  if (!fs.existsSync(out)) return fail('Testes', `${name}: não foi possível executar.\n${tail(output)}`);
  const report = JSON.parse(fs.readFileSync(out, 'utf8'));
  const realRoot = fs.realpathSync(ROOT);
  for (const suite of report.testResults) {
    const file = path.relative(realRoot, fs.realpathSync(suite.name)).split(path.sep).join('/');
    passedTests.set(file, suite.assertionResults.filter((t) => t.status === 'passed').map((t) => t.title));
    for (const t of suite.assertionResults) if (t.status === 'failed') fail('Testes', `${file}: ${t.fullName}`);
    for (const t of suite.assertionResults) {
      if (name === 'app' && t.status === 'passed' && !t.numPassingAsserts) fail('Testes', `${file}: "${t.title}" não verifica nada`);
    }
    // expect(true).toBe(true) conta como verificação, mas compara um valor com ele mesmo
    const source = fs.readFileSync(suite.name, 'utf8');
    for (const [text] of source.matchAll(/expect\(\s*(true|false|null|undefined|\d+|'[^']*'|"[^"]*")\s*\)\.\w+\([^)]*\)/g)) {
      fail('Testes', `${file}: ${text} não testa o código`);
    }
    if (suite.status === 'failed' && !suite.assertionResults.some((t) => t.status === 'failed')) {
      fail('Testes', `${file}: a suíte não executou`);
    }
  }
  if (code !== 0 && failures.length === before) fail('Testes', `${name}: ${tail(output)}`);
  if (!report.numPassedTests) fail('Testes', `${name}: nenhum teste passou.`);
  notes.push(`${name}: ${report.numPassedTests} testes passaram em ${report.testResults.length} arquivos`);
}

const DOCS = ['AGENTS.md', 'CLAUDE.md', ...walk('.agents'), ...walk('.sdd', ['.sdd/history'])].filter((f) => f.endsWith('.md'));

function checkLinks() {
  for (const file of DOCS) {
    if (!exists(file)) {
      fail('Documentos', `${file} não existe`);
      continue;
    }
    for (const [, link] of read(file).matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (/^(https?|mailto):/.test(link)) continue;
      if (link.startsWith('file:')) fail('Documentos', `${file}: link só funciona nesta máquina: ${link}`);
      else if (!fs.existsSync(path.resolve(ROOT, path.dirname(file), decodeURI(link)))) {
        fail('Documentos', `${file}: link quebrado para ${link}`);
      }
    }
  }
}

// Skills precisam funcionar no Codex (.agents/skills) e no Claude (.claude/skills)
function checkSkills() {
  const dirs = (base) =>
    exists(base) ? fs.readdirSync(path.join(ROOT, base)).filter((n) => !n.startsWith('.')).sort() : [];
  const skills = dirs('.agents/skills');
  if (!skills.length) fail('Documentos', '.agents/skills está vazio');
  for (const name of skills) {
    const file = `.agents/skills/${name}/SKILL.md`;
    const header = exists(file) ? (read(file).match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '') : '';
    if (header.match(/^name: (.+)$/m)?.[1].trim() !== name) fail('Documentos', `${file}: "name" ausente ou diferente da pasta`);
    if (!/^description: \S/m.test(header)) fail('Documentos', `${file}: sem "description"`);
    const bridge = path.join(ROOT, '.claude/skills', name);
    const target = path.join(ROOT, '.agents/skills', name);
    if (!fs.existsSync(bridge) || fs.realpathSync(bridge) !== fs.realpathSync(target)) {
      fail('Documentos', `.claude/skills/${name} não aponta para .agents/skills/${name}`);
    }
  }
  for (const name of dirs('.claude/skills')) {
    if (!skills.includes(name)) fail('Documentos', `.claude/skills/${name} não existe em .agents/skills`);
  }
}

// Caminhos do harness citados nas regras precisam existir
function checkRulePaths() {
  for (const file of DOCS.filter((f) => f === 'AGENTS.md' || f.startsWith('.agents/')).filter(exists)) {
    for (const [, cited] of read(file).matchAll(/`((?:\.agents|\.sdd|\.claude|\.github|scripts)\/[^`\s]*)`/g)) {
      if (!/[<>*{}]|\.\.\./.test(cited) && !exists(cited)) fail('Documentos', `${file}: cita caminho inexistente: ${cited}`);
    }
  }
}

// Tabelas usadas no código precisam existir em uma migration
function checkMigrations() {
  const sql = walk('supabase/migrations').filter((f) => f.endsWith('.sql')).map(read).join('\n').replace(/--.*$/gm, '');
  const created = new Set(
    [...sql.matchAll(/create\s+(?:table|(?:or\s+replace\s+)?view)\s+(?:if\s+not\s+exists\s+)?(?:"?public"?\.)?"?(\w+)"?/gi)].map((m) => m[1])
  );
  const used = new Map();
  for (const file of SOURCES.flatMap((dir) => walk(dir)).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))) {
    for (const m of read(file).matchAll(/(storage\s*)?\.from\(\s*['"`]([\w-]+)['"`]/g)) {
      if (!m[1] && !used.has(m[2])) used.set(m[2], file);
    }
  }
  for (const [table, file] of used) {
    if (!created.has(table)) count(`migration|${table}`, `Tabela "${table}" (${file}) não tem migration`);
  }
}

// Features: cada critério precisa de prova quando a feature é declarada aprovada
const FEATURES = '.sdd/features';
const STATUSES = ['em-andamento', 'aprovada'];
const CRITERION = /\b(AC\d+|UC\d+|ERR-[A-Z]+-\d+)\b/g;

function featureProblems(name) {
  const dir = `${FEATURES}/${name}`;
  const problems = [];
  const rules = exists(`${dir}/2.business_rules.md`) ? read(`${dir}/2.business_rules.md`) : '';
  const ids = [...new Set([...rules.matchAll(CRITERION)].map((m) => m[1]))];
  if (!ids.length) problems.push('2.business_rules.md não tem critérios com ID (AC01, UC01, ERR-XXX-01)');

  let proofs = {};
  try {
    proofs = JSON.parse(read(`${dir}/provas.json`)).provas ?? {};
  } catch {
    problems.push('provas.json ausente ou inválido');
  }
  for (const id of ids) {
    const list = [proofs[id] ?? []].flat();
    if (!list.length) problems.push(`${id}: sem prova`);
    for (const p of list) {
      if (p?.tipo === 'teste') {
        if (!p.arquivo || !exists(p.arquivo)) problems.push(`${id}: arquivo de teste não existe: ${p.arquivo}`);
        else if (!p.teste || !passedTests.get(p.arquivo)?.includes(p.teste)) {
          problems.push(`${id}: nenhum teste aprovado com o título "${p.teste}" em ${p.arquivo}`);
        }
      } else if (p?.tipo === 'manual') {
        const missing = ['data', 'por', 'ambiente', 'verificado'].filter((k) => !String(p[k] ?? '').trim());
        if (missing.length) problems.push(`${id}: prova manual sem ${missing.join(', ')}`);
        if (p.resultado !== 'aprovado') problems.push(`${id}: prova manual sem resultado "aprovado"`);
      } else problems.push(`${id}: tipo de prova inválido (use "teste" ou "manual")`);
    }
  }
  for (const id of Object.keys(proofs)) if (!ids.includes(id)) problems.push(`${id}: prova para critério que não existe na spec`);

  // Relatórios só podem citar testes que existem
  const tests = SOURCES.flatMap((dir) => walk(dir)).filter((f) => /\.test\.tsx?$/.test(f));
  for (const doc of ['5.regression_audit.md', '6.walkthrough.md']) {
    if (!exists(`${dir}/${doc}`)) {
      problems.push(`${doc} não existe`);
      continue;
    }
    for (const cited of new Set(read(`${dir}/${doc}`).match(/[\w./()-]+\.test\.tsx?/g) ?? [])) {
      const ok = SOURCES.some((dir) => cited.startsWith(`${dir}/`)) ? tests.includes(cited) : tests.some((t) => t.endsWith(`/${path.basename(cited)}`));
      if (!ok) problems.push(`${doc} cita teste inexistente: ${cited}`);
    }
  }
  return problems;
}

function checkFeatures(legacy) {
  const names = exists(FEATURES)
    ? fs.readdirSync(path.join(ROOT, FEATURES), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
    : [];
  if (feature && !names.includes(feature)) return fail('Provas', `Feature "${feature}" não existe em ${FEATURES}`);
  for (const name of names) {
    if (legacy.includes(name) && name !== feature) continue;
    let status;
    try {
      status = JSON.parse(read(`${FEATURES}/${name}/provas.json`)).status;
    } catch {
      fail('Provas', `${name}: provas.json ausente ou inválido`);
      continue;
    }
    if (!STATUSES.includes(status)) fail('Provas', `${name}: status inválido "${status}" (use ${STATUSES.join(' ou ')})`);
    const problems = featureProblems(name);
    if (status === 'aprovada' || name === feature) problems.forEach((p) => fail('Provas', `${name} | ${p}`));
    else if (problems.length) notes.push(`${name} está em andamento, com ${problems.length} pendências de prova`);
  }
}

function applyBaseline(baseline) {
  const allowed = baseline.legado ?? {};
  if (updateBaseline) {
    const firstTime = !fs.existsSync(BASELINE);
    const next = {};
    for (const key of Object.keys(found).sort()) {
      const limit = firstTime ? Infinity : (allowed[key] ?? 0);
      const value = Math.min(found[key].total, limit);
      if (value > 0) next[key] = value;
    }
    fs.writeFileSync(BASELINE, `${JSON.stringify({ ...baseline, legado: next }, null, 2)}\n`);
    Object.assign(allowed, next);
    notes.push('legado atualizado em scripts/verify-baseline.json');
  }
  let old = 0;
  let fixed = 0;
  for (const [key, { total, details }] of Object.entries(found)) {
    const limit = allowed[key] ?? 0;
    old += Math.min(total, limit);
    if (total > limit) {
      const [type] = key.split('|');
      const extra = limit ? ` (${total} ocorrências; o legado permite ${limit})` : '';
      fail(type === 'lint' ? 'ESLint' : 'Banco', `${details.slice(0, 5).join('\n')}${extra}`);
    }
  }
  for (const [key, limit] of Object.entries(allowed)) fixed += Math.max(0, limit - (found[key]?.total ?? 0));
  if (old) notes.push(`${old} problemas antigos tolerados como legado`);
  if (fixed && !updateBaseline) notes.push(`${fixed} problemas antigos foram corrigidos; rode "yarn verify --update-baseline"`);
}

// Verifica o commit em uma worktree temporária, com as mesmas dependências instaladas
function verifyCommit(ref) {
  const git = (...p) => spawnSync('git', p, { cwd: ROOT, encoding: 'utf8' });
  const sha = git('rev-parse', '--verify', `${ref}^{commit}`).stdout.trim();
  if (!sha) {
    console.error(`Commit não encontrado: ${ref}`);
    return 2;
  }
  if (git('cat-file', '-e', `${sha}:scripts/verify.mjs`).status !== 0) {
    console.log(`Commit ${sha.slice(0, 7)} é anterior ao verify; nada a verificar.`);
    return 0;
  }
  const webModules = path.join('web', 'node_modules');
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-commit-'));
  const dir = path.join(base, 'app');
  try {
    const added = git('worktree', 'add', '--detach', dir, sha);
    if (added.status !== 0) {
      console.error(added.stderr);
      return 1;
    }
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'));
    // Commits anteriores ao site não têm a pasta web/
    if (fs.existsSync(path.join(dir, webModules, '..')) && fs.existsSync(path.join(ROOT, webModules))) {
      fs.symlinkSync(path.join(ROOT, webModules), path.join(dir, webModules));
    }
    const rest = args.filter((a, i) => a !== '--commit' && args[i - 1] !== '--commit');
    return spawnSync(process.execPath, [path.join(dir, 'scripts/verify.mjs'), ...rest], { cwd: dir, stdio: 'inherit' }).status ?? 1;
  } finally {
    fs.rmSync(path.join(dir, 'node_modules'), { force: true });
    fs.rmSync(path.join(dir, webModules), { force: true });
    git('worktree', 'remove', '--force', dir);
    fs.rmSync(base, { recursive: true, force: true });
  }
}

const started = Date.now();
if (!exists('node_modules')) {
  console.error('Dependências não instaladas. Rode "yarn install".');
  process.exit(2);
}
if (!exists(`${WEB}/node_modules`)) {
  console.error('Dependências do site não instaladas. Rode "yarn --cwd web install".');
  process.exit(2);
}
const baseline = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : { featuresLegadas: [], legado: {} };
if (!fs.existsSync(BASELINE) && !updateBaseline) fail('Legado', 'scripts/verify-baseline.json não existe');
await Promise.all([checkTypes(), checkLint(), checkAppTests(), checkSite(), checkSiteTests()]);
checkLinks();
checkSkills();
checkRulePaths();
checkMigrations();
checkFeatures(baseline.featuresLegadas ?? []);
applyBaseline(baseline);

const checks = ['TypeScript', 'ESLint', 'Testes', 'Site', 'Documentos', 'Banco', 'Provas', 'Legado'];
for (const check of checks) {
  const items = failures.filter((f) => f.check === check);
  if (check === 'Legado' && !items.length) continue;
  console.log(`${items.length ? '❌' : '✅'} ${check}`);
  for (const { message } of items) console.log(`   ${message.replaceAll('\n', '\n   ')}`);
}
for (const note of notes) console.log(`ℹ️  ${note}`);
console.log(`\n${failures.length ? 'REPROVADO' : 'APROVADO'} em ${((Date.now() - started) / 1000).toFixed(1)}s`);
process.exitCode = failures.length ? 1 : 0;
