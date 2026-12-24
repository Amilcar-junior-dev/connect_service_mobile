---
name: kickoff
description: Alinha o escopo antes de codificar, escolhendo a trilha (rápida, média ou completa) e levantando casos não previstos. Use ao iniciar qualquer tarefa que altere código.
---

# Skill: Kickoff (Alinhamento de Requisitos)

Esta habilidade é ativada no início de qualquer tarefa de implementação ou refatoração. O objetivo é alinhar o escopo da tarefa, identificar cenários não tratados e garantir que o desenvolvimento comece sem ambiguidades.

## Fluxo de Execução Obrigatório para a IA:

0. **Escolha da Trilha:**
   - Leia `.agents/rules/04-trilhas.md` e diga a trilha e o motivo em uma frase.
   - Rápida: siga direto para a correção, sem os passos abaixo. Completa: use a skill `build-feature`.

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
     - Criar o checklist de sub-tarefas em `.sdd/features/<feature>/4.tasks.md`, se for uma feature.
     - Apresentar o plano de implementação técnico no chat para aprovação final do desenvolvedor antes de escrever qualquer código.
