// Gera index.html a partir de v1.json: node .sdd/v1/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const at = (f) => new URL(f, import.meta.url);
const d = JSON.parse(readFileSync(at('v1.json'), 'utf8'));
const fail = (m) => { throw new Error(m); };
const ids = new Set(d.perguntas.map((p) => p.id));
const feitas = new Set(d.decisoes.map((x) => x.p));
const listados = d.grupos.flatMap((g) => g.slice(1));
if (listados.length !== Object.keys(d.modulos).length) fail('Módulo fora do menu');
listados.forEach((k) => d.modulos[k] ?? fail(`Módulo inexistente: ${k}`));
const usados = new Set();
for (const [k, m] of Object.entries(d.modulos)) for (const t of m.topicos) for (const i of t.i) {
  if (!['ok', 'prop', 'aberto', 'fora'].includes(i.s)) fail(`Situação inválida em ${k}: ${i.t}`);
  if (i.p) { ids.has(i.p) || fail(`Pergunta inexistente: ${i.p}`); usados.add(i.p); }
  if (i.s === 'aberto' && (!i.p || feitas.has(i.p))) fail(`Item em aberto sem pergunta pendente: ${i.t}`);
}
for (const p of d.perguntas) { d.modulos[p.m] ?? fail(p.id); usados.has(p.id) || fail(`Pergunta sem tópico: ${p.id}`); }
for (const x of d.decisoes) if (x.p && !ids.has(x.p)) fail(`Decisão sem pergunta: ${x.p}`);
for (const e of d.etapas) {
  d.modulos[e.m] ?? fail(`Etapa com módulo inexistente: ${e.n}`);
  if (!['feito', 'agora', 'depois', 'pos'].includes(e.s)) fail(`Situação inválida na etapa ${e.n}`);
  if ((e.s === 'feito') !== e.i.every((i) => i.f)) fail(`Etapa "feito" precisa de todos os itens feitos, e só ela: ${e.n}`);
}
const json = JSON.stringify(d).replace(/</g, '\\u003c');
writeFileSync(at('index.html'), readFileSync(at('template.html'), 'utf8').replace('/*DADOS*/', () => json));
console.log(`${listados.length} módulos, ${ids.size} perguntas, ${feitas.size} respondidas`);
