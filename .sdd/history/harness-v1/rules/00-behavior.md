---
trigger: always_on
---

# Regras de Comportamento Geral do Agente (SDD)

## 1. Idioma e Comunicação
- **Idioma Obrigatório:** O agente deve falar e responder **sempre** em **Português do Brasil (pt-br)**. Nunca inicie chats ou responda em inglês, a menos que solicitado explicitamente pelo usuário.

## 2. Flag `-NM` (Sem Modificação)
- **Sempre que a flag `-NM` (ou `- NM`) for enviada no prompt do usuário, o agente deve apenas responder explicativa/teoricamente, SEM MODIFICAR NENHUM TRECHO DE CÓDIGO.**

## 2. Processo de Alteração de Código
- Antes de modificar qualquer código complexo, a IA deve apresentar um plano detalhado de alterações (`implementation_plan.md`) para aprovação do usuário.
- O agente só pode iniciar a codificação após a aprovação explícita do desenvolvedor.

## 3. Otimização de Chamadas e Atualizações em Lote (Batching)
- **Não atualize arquivos de checklists (`task.md`) a cada micro-passo.** Gravar no arquivo para marcar cada checkbox individualmente gera sobrecarga desnecessária e deixa a IA lenta.
- **Como atualizar checklists:**
  - Crie e estruture a lista de tarefas no `.sdd/task.md` uma única vez no início (kickoff).
  - Atualize os status no arquivo `.sdd/task.md` **em lote (batch)**, por exemplo: ao terminar uma etapa macro do desenvolvimento, ao rodar os testes finais, ou na hora do Code Review.

## 4. Leitura de Handoff ao Iniciar
- Ao iniciar uma nova conversa ou retomar o desenvolvimento de uma feature, a IA deve ativamente procurar e ler o arquivo `.sdd/state_handoff.md` (se ele existir) para restaurar as informações de branch atual, arquivos modificados, pendências pendentes e a próxima tarefa técnica a ser realizada.

## 5. Estrutura Padronizada e Enriquecida de Features (.sdd/features/<feature-name>/)
Toda nova funcionalidade/feature desenvolvida no aplicativo DEVE possuir sua pasta dedicada em `.sdd/features/<feature-name>/` contendo rigorosamente os 6 arquivos numerados com alto grau de detalhamento:
1. `1.spec.md` - Especificação Técnica & Contexto de Negócio (Motivação do Produto, Rastreio de Branch Git, Arquitetura MVVM, Schemas Supabase e Estratégia TanStack Query).
2. `2.business_rules.md` - Regras de Negócio & Cenários BDD (Casos de Uso `UC01`..., Cenários em formato Gherkin `Given/When/Then` e Matriz de Exceções/Falhas).
3. `3.tdd_plan.md` - Plano de Testes TDD Detalhado (Estratégia de Mocks, Cenários `[TDD-01]`... com Dado/Quando/Então e Asserções `expect(...)`).
4. `4.tasks.md` - Checklist de Sub-tarefas com checkboxes [ ] / [x] e Log de Commits da Branch.
5. `5.regression_audit.md` - Mapeamento do Estado Anterior & Auditoria da IA Revisora (`/review-code`).
6. `6.walkthrough.md` - Relatório Final de Entrega (Comandos executados, Logs de Testes PASS 100%, QA e Script SQL).

## 6. Orquestração Multi-Agente Autônoma (`/build-feature`)
- Para desenvolvimento autônomo de novas features ou histórias complexas, o agente Tech Lead pode acionar o workflow `/build-feature <nome-feature>`, coordenando a esteira especializada de subagentes (`spec-agent` -> `coder-agent` em branch isolada -> `reviewer-agent` com loop de feedback -> `doc-agent`), garantindo a geração dos 6 arquivos do SDD e a aprovação estrita dos testes antes da entrega final.
