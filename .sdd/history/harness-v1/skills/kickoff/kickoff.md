---
name: kickoff
description: Triggered automatically when starting a new task, feature, or refactoring. Guides the agent to read the DoR, analyze edge cases, and align with the developer before coding.
---

# Skill: Kickoff (Alinhamento de Requisitos)

Esta habilidade é ativada no início de qualquer tarefa de implementação ou refatoração. O objetivo é alinhar o escopo da tarefa, identificar cenários não tratados e garantir que o desenvolvimento comece sem ambiguidades.

## Fluxo de Execução Obrigatório para a IA:

1. **Leitura do DoR (Definition of Ready):**
   - Antes de sugerir qualquer plano de implementação, o agente deve ler a documentação/DoR da tarefa atual (armazenada na pasta `.notion-sync/` ou em `.sdd/`).
   
2. **Análise Crítica de Requisitos:**
   - O agente deve interpretar o DoR e analisar ativamente se existem:
     - Casos limítrofes (edge cases) não especificados no requisito.
     - Efeitos colaterais não documentados em outras telas ou fluxos.
     - Cenários de erro não tratados (falha de rede, erro no Supabase, ausência de permissões nativas).

3. **Alinhamento e Entrevista:**
   - Se houver qualquer cenário não mapeado, ambiguidade ou sugestão de melhoria arquitetural, o agente **deve listar essas dúvidas organizadas por tópicos no chat** e discuti-las com o desenvolvedor antes de iniciar o código.
   - O objetivo desta conversa é expor novos casos de uso e blindar o escopo.

4. **Planejamento Técnico e Checklist:**
   - Após alinhar as dúvidas com o desenvolvedor, o agente deve:
     - Atualizar o arquivo `.sdd/task.md` com o checklist detalhado de sub-tarefas da feature.
     - Apresentar o plano de implementação técnico (`implementation_plan.md`) para aprovação final do desenvolvedor antes de escrever qualquer código.
