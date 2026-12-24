---
name: review-code
description: Revisa alterações com contexto limpo, conferindo critérios de aceite, bugs, regressões e padrões do projeto. Use quando pedirem revisão de código, /review-code ou parecer de aprovação. Não use para revisar código escrito na mesma conversa.
---

# Skill: review-code

Esta skill realiza uma revisão técnica sênior e detalhada das alterações locais no app React Native `connect_service_mobile`, prevendo bugs lógicos, vazamento de escopo, regressões móveis e gerando um relatório completo de qualidade com plano de testes.

## Condição de Partida
- A revisão roda com **contexto limpo**: subagentes ou, sem eles, uma sessão nova. Se você escreveu este código nesta conversa, não o revise: gere o pacote e avise o desenvolvedor.
- O ponto de partida é o pacote de revisão. Se não recebeu um, gere:

```bash
yarn review:pack --feature <nome>            # feature: spec, provas, diff e verify
yarn review:pack --nome <tarefa> --base HEAD # só o que ainda não foi commitado
```

- Trilha média: um revisor aplica as listas do `qa-reviewer` e do `tech-reviewer`. Trilha completa: um revisor para cada papel.
- O revisor não altera código. Todo critério de aceite sem prova é 🔴 reprovado.

## Passos de Execução da IA:

1. **Análise de Escopo e Metadados (Git Diff):**
   - Leia o diff do pacote e abra os arquivos no projeto quando precisar de contexto.
   - Avalie se as mudanças vazaram para fora do escopo original da feature/história.

2. **Detecção de Inconsistências Técnicas (Bugs Lógicos & Mobile):**
   - **Mapeamento de Estado (Zustand/MMKV):** Verifique se seletores ou estados observados em wrappers de modais e telas correspondem exatamente às stores modificadas (evitando que modais quebrem).
   - **Tipagem e Comparação Estrita:** Verifique se comparações (`===`) de chaves ou IDs podem falhar devido a incompatibilidade de tipos (ex: string vs number) e exija normalização preventiva.
   - **Otimização de Transições e Ciclo de Vida:** Verifique se operações pesadas ou chamadas de API (Supabase) são disparadas indevidamente na desmontagem de componentes (unmount) ou quando a tela perde o foco.
   - **Logs e Resíduos:** Procure por `console.log`, `console.count` ou comentários de depuração e ordene a remoção.
   - **Gitignores e Segurança:** Verifique se arquivos de ignore não foram modificados de forma a versionar arquivos locais sensíveis (como `.env` ou `.notion-sync/`).

3. **Validação de Regras de Negócio, Testes e Performance:**
   - Mapeie se as regras de negócio conhecidas (permissões por nível, fluxos de cadastros, biometria nativa, Supabase) foram preservadas.
   - Execute as verificações do `AGENTS.md` e separe o que é novo do que já existia.
   - Detecte timers abertos ou vazamento de handlers assíncronos (especialmente em listeners do Supabase ou TurboModules).

4. **Geração do Relatório de Code Review:**
   - Na trilha rápida, basta o parecer no chat. Nas demais, gere o relatório.
   - Se for uma feature, salve em `.sdd/features/<feature>/5.regression_audit.md`; nos demais casos, em `.sdd/reviews/review_<hash_ou_nome>.md`.
   - O documento deve possuir as seguintes seções estruturadas:
     1. **Identificação:** Branch de origem, destino, escopo (adições/remoções) e status final.
     2. **Resumo Executivo:** O que a branch traz de melhorias.
     3. **Inconsistências Encontradas e Corrigidas:** Tabela detalhada de divergências de Zustand, tipagem, vazamentos de chamadas ou modais.
     4. **Regras de Negócio Preservadas:** Tabela de impacto de regras.
     5. **Cobertura de Testes e Qualidade Estática:** Status da suíte de testes, ESLint e TypeScript dos arquivos afetados.
     6. **Checklist de Homologação Manual (QA/Smoke Test):** Um checklist passo a passo prático para testar a entrega no emulador Android e no simulador iOS.
     7. **Riscos Residuais:** pontos de atenção e o que não foi verificado.
     8. **Parecer Final:** `🟢 RECOMENDO APROVAR` ou `🔴 RECOMENDO NÃO APROVAR`.
