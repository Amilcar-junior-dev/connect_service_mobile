# Workflow: /handoff

Este workflow é acionado no final de uma sessão ou dia de trabalho para capturar o "estado mental" atual e garantir a continuidade da tarefa em chats futuros.

## Passos de Execução da IA:
1. **Analise o Estado Local:**
   - Rode `git status` para identificar a branch ativa e arquivos modificados/não commitados.
2. **Resuma a Sessão:**
   - Identifique o que foi concluído na tarefa atual.
   - Identifique o que está em progresso, quais os impedimentos técnicos atuais ou erros pendentes.
   - Defina a próxima ação imediata de desenvolvimento (ex: arquivo, linha e ajuste necessário).
3. **Grave no Arquivo:**
   - Crie ou sobrescreva o arquivo `.sdd/state_handoff.md` com as informações acima, usando um formato curto e objetivo.
4. **Notifique no Chat:**
   - Confirme a gravação do handoff e mostre o link do arquivo gerado para o desenvolvedor.
