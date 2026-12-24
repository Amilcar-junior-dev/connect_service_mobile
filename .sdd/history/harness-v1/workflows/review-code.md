# Workflow: /review-code (connect_service_mobile)

Este workflow realiza uma revisão técnica sênior e detalhada das alterações locais no app React Native `connect_service_mobile`, prevendo bugs lógicos, vazamento de escopo, regressões móveis e gerando um relatório completo de qualidade com plano de testes.

## Passos de Execução da IA:

1. **Análise de Escopo e Metadados (Git Diff):**
   - Execute `git status` e `git diff` para mapear os arquivos afetados, linhas adicionadas/removidas.
   - Avalie se as mudanças vazaram para fora do escopo original da feature/história.

2. **Detecção de Inconsistências Técnicas (Bugs Lógicos & Mobile):**
   - **Mapeamento de Estado (Zustand/MMKV):** Verifique se seletores ou estados observados em wrappers de modais e telas correspondem exatamente às stores modificadas (evitando que modais quebrem).
   - **Tipagem e Comparação Estrita:** Verifique se comparações (`===`) de chaves ou IDs podem falhar devido a incompatibilidade de tipos (ex: string vs number) e exija normalização preventiva.
   - **Otimização de Transições e Ciclo de Vida:** Verifique se operações pesadas ou chamadas de API (Supabase) são disparadas indevidamente na desmontagem de componentes (unmount) ou quando a tela perde o foco.
   - **Logs e Resíduos:** Procure por `console.log`, `console.count` ou comentários de depuração e ordene a remoção.
   - **Gitignores e Segurança:** Verifique se arquivos de ignore não foram modificados de forma a versionar arquivos locais sensíveis (como `.env` ou `.agents/`).

3. **Validação de Regras de Negócio, Testes e Performance:**
   - Mapeie se as regras de negócio conhecidas (permissões por nível, fluxos de cadastros, biometria nativa, Supabase) foram preservadas.
   - Verifique a execução da suíte de testes unitários locais (`yarn test`) e filtre erros de ESLint/TS apenas para os arquivos modificados.
   - Detecte timers abertos ou vazamento de handlers assíncronos (especialmente em listeners do Supabase ou TurboModules).

4. **Geração do Relatório de Code Review:**
   - Salve o relatório em `.sdd/reviews/review_<hash_do_commit_ou_feature>.md`.
   - O documento deve possuir as seguintes seções estruturadas:
     1. **Identificação:** Branch de origem, destino, escopo (adições/remoções) e status final.
     2. **Resumo Executivo:** O que a branch traz de melhorias.
     3. **Inconsistências Encontradas e Corrigidas:** Tabela detalhada de divergências de Zustand, tipagem, vazamentos de chamadas ou modais.
     4. **Regras de Negócio Preservadas:** Tabela de impacto de regras.
     5. **Cobertura de Testes e Qualidade Estática:** Status da suíte de testes, ESLint e TypeScript dos arquivos afetados.
     6. **Checklist de Homologação Manual (QA/Smoke Test):** Um checklist passo a passo prático para testar a entrega no emulador Android e no simulador iOS.
     7. **Riscos Residuais e Nível de Confiança:** Percentual de confiança (ex: 95%) e pontos de atenção.
     8. **Parecer Final:** `🟢 RECOMENDO APROVAR` ou `🔴 RECOMENDO NÃO APROVAR`.
