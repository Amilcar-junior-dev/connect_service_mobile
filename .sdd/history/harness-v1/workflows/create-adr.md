# Workflow: /create-adr

Este workflow é usado para gerar novos arquivos de Decisão Técnica (ADR) na pasta de arquitetura do projeto.

## Passos de Execução da IA:
1. **Solicitar Informações:** Pedir ao desenvolvedor o título da decisão técnica, contexto do problema e alternativas analisadas.
2. **Determinar ID Sequencial:** Varrer a pasta `.sdd/decisions/` para descobrir o próximo número sequencial (ex: `0004`).
3. **Gerar o Arquivo ADR:**
   - Criar o arquivo `.sdd/decisions/<id>-<nome_da_decisao>.md`.
   - Preencher com as seções padrões: Título, Data, Contexto, Decisão e Consequências.
4. **Atualizar o Index:** Adicionar a nova decisão na tabela de decisões em `.sdd/decisions/README.md`.
5. **Notificar no Chat:** Exibir o link do arquivo gerado para revisão e validação final do desenvolvedor.
