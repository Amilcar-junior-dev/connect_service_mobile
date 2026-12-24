---
trigger: always_on
---

# Auditoria de Regressão e Processo de Validação Cruzada (Global)

Esta regra define como e quando validar regressões e registrar o histórico de tarefas de forma eficiente no `connect_service_mobile`.

## 1. Condicionalidade do Inventário Prévio (Mapeamento de Regressão)
O mapeamento físico do estado anterior (`before_review.md`) **NÃO** deve ser gerado para todas as tarefas.
- **Para Tarefas Simples (Ex: remoção de logs, ajustes visuais de layout, correções simples de testes ou pequenos bugs):** 
  - A IA **NÃO deve** criar um arquivo físico de inventário em `.sdd/tasks/`.
  - A IA deve apenas listar brevemente as modificações planejadas diretamente no chat ou no plano de implementação (se houver), sem criar arquivos extras.
- **Para Alterações Complexas (Ex: refatorar telas inteiras para MVVM, alterar regras de autenticação/Supabase, implementar TurboModules nativos ou fluxos de pagamento/agendamento):**
  - A IA **deve** criar o arquivo físico `.sdd/tasks/<feature_name>_before_review.md` mapeando todas as ações de UI, dispatches, navegações e timers antes de mexer no código.

## 2. Momento da Validação Cruzada (Verificação de Regressão)
- A comparação detalhada contra o `git diff` e o inventário de regressão não deve ser executada após cada pequeno ajuste de arquivo.
- Ela deve ocorrer **apenas no final**, quando a implementação ou refatoração completa da feature for concluída, integrada como parte do processo de Code Review (`/review-code`).

## 3. Histórico de Ações da Feature
- Ao finalizar a tarefa, o histórico cumulativo das ações tomadas na feature deve ser atualizado no arquivo `.sdd/tasks/<feature_name>_history.md`.
