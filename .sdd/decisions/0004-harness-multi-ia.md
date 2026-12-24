# 0004 - Harness Compatível com Qualquer IA e Revisão Independente

## Status
- **Aprovada** (22/12/2026)
- Substitui, no ADR 0001, a obrigatoriedade de `?.` em todo acesso por ponto.

## Contexto
As regras estavam em `.agents/`, fora do Git e sem um arquivo de entrada para Claude Code e Codex. Havia instruções contraditórias, três arquivos de progresso divergentes e aprovação baseada apenas no relato da IA. A feature de Clientes foi aprovada com critérios de aceite não atendidos.

## Decisão
1. `AGENTS.md` é a fonte única de regras; `CLAUDE.md` e a regra do Cursor apenas apontam para ele.
2. `.agents/` e `.sdd/` são versionados. `.notion-sync/` permanece privado.
3. `.sdd/STATE.md` é o único arquivo de progresso.
4. Programação e revisão usam contextos separados. Sem subagentes, a revisão ocorre em uma sessão nova.
5. Critério de aceite sem prova é reprovado.
6. Os fluxos são skills em `.agents/skills/`; `.claude/skills/` só aponta para elas. Os arquivos em `.agents/workflows/` são atalhos de compatibilidade.
7. O processo segue três trilhas (`.agents/rules/04-trilhas.md`), conforme o risco da mudança.
8. `?.` é usado quando o valor pode ser nulo ou indefinido, não em todos os acessos.

## Consequências
- Qualquer IA com acesso ao repositório parte das mesmas regras.
- O `yarn verify` é a trava comum, usada pela IA, pelo pre-push e pelo GitHub Actions. Problemas anteriores ficam em `scripts/verify-baseline.json`, que só pode diminuir.
