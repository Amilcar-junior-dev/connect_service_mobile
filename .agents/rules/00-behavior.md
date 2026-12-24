---
trigger: always_on
---

# Regras de Comportamento Geral do Agente (SDD)

As regras essenciais (idioma, `-NM`, aprovação, commits) estão no `AGENTS.md`. Este arquivo detalha o processo.

## 1. Plano e Checklists
- O plano de uma mudança complexa é apresentado no chat ou no recurso de plano da ferramenta. Só codifique após a aprovação explícita do desenvolvedor.
- O checklist de uma feature fica em `.sdd/features/<feature>/4.tasks.md`. Atualize em lote, ao fim de cada etapa, e só marque `[x]` no que foi verificado.

## 2. Estado do Projeto
- `.sdd/STATE.md` é o único arquivo de progresso. Leia ao iniciar e atualize ao concluir uma etapa ou encerrar a sessão.
- Mantenha-o curto: substitua informações antigas em vez de acumular histórico.

## 3. Estrutura Padronizada e Enriquecida de Features (.sdd/features/<feature-name>/)
Toda nova feature completa desenvolvida no aplicativo DEVE possuir sua pasta dedicada em `.sdd/features/<feature-name>/` contendo rigorosamente os 6 arquivos numerados com alto grau de detalhamento:
1. `1.spec.md` - Especificação Técnica & Contexto de Negócio (Motivação do Produto, Rastreio de Branch Git, Arquitetura MVVM, Schemas Supabase e estratégia de estado).
2. `2.business_rules.md` - Regras de Negócio & Cenários BDD (Casos de Uso `UC01`..., Cenários em formato Gherkin `Given/When/Then` e Matriz de Exceções/Falhas).
3. `3.tdd_plan.md` - Plano de Testes TDD Detalhado (Estratégia de Mocks, Cenários `[TDD-01]`... com Dado/Quando/Então e Asserções `expect(...)`).
4. `4.tasks.md` - Checklist de Sub-tarefas com checkboxes [ ] / [x] e Log de Commits da Branch.
5. `5.regression_audit.md` - Mapeamento do Estado Anterior & Auditoria da IA Revisora (`/review-code`).
6. `6.walkthrough.md` - Relatório Final de Entrega (Comandos executados, resultado real dos testes, QA e Script SQL).

### Provas (`provas.json`)
Além dos 6 arquivos, cada feature tem um `provas.json`, lido pelo `yarn verify`. Todo `ACxx`, `UCxx` e `ERR-XXX-xx` de `2.business_rules.md` precisa de uma prova, ou de uma lista delas:

```json
{
  "status": "em-andamento",
  "provas": {
    "AC01": { "tipo": "teste", "arquivo": "src/.../x.test.ts", "teste": "título exato do teste" },
    "AC02": { "tipo": "manual", "data": "2026-12-22", "por": "nome", "ambiente": "iPhone 16, iOS 26", "verificado": "o que foi feito e observado", "resultado": "aprovado" }
  }
}
```

- `em-andamento`: as pendências aparecem como aviso. `aprovada`: qualquer pendência reprova.
- Só mude para `aprovada` depois da revisão independente e com `yarn verify --feature <nome>` passando.
- O `verify` confirma que o teste existe e passou, não que ele cobre o critério. Isso é trabalho do `qa-reviewer`.

## 4. Separação de Papéis
- Features completas seguem a skill `build-feature`: `spec-agent` → `coder-agent` → `qa-reviewer` e `tech-reviewer` → `doc-agent`.
- Quem escreve o código não o aprova. Os revisores trabalham com **contexto limpo**: recebem a spec, as regras, o diff e os resultados das verificações, nunca a conversa ou as justificativas de quem programou.
- Se a ferramenta não tiver subagentes, a revisão acontece em uma **sessão nova**, nunca na mesma conversa.
- Em features importantes, prefira uma IA diferente na revisão (ex.: Claude programa e Codex revisa).
