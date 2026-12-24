# Workflow: /build-feature <nome_da_feature>

Este workflow orquestra uma esteira autônoma multi-agente para planejar, codificar, revisar e documentar uma nova funcionalidade (Feature) no **connect_service_mobile**, respeitando rigorosamente a arquitetura MVVM, a stack Expo 54 / NativeWind / Supabase / Zustand e o padrão SDD de 6 arquivos.

---

## Papéis da Equipe Autônoma

| Agente | Persona / Função | Modelo | Modo de Workspace |
| :--- | :--- | :--- | :--- |
| **Tech Lead** | Orquestrador principal & Filtro de Falsos Positivos | `pro` | `inherit` |
| **`spec-agent`** | Arquiteto de Software & Product Spec | `pro` | `inherit` |
| **`coder-agent`** | Desenvolvedor Mobile & TDD | `flash` ou `pro` | `branch` (Isolado) |
| **`qa-reviewer`** | QA Adversarial & BDD Red Team (Regras & Casos de Borda) | `pro` | `inherit` |
| **`tech-reviewer`** | Arquiteto de Software & Engenharia (MVVM, Standards & Memória) | `pro` | `inherit` |
| **`doc-agent`** | Technical Writer & Integrador SDD | `flash_lite` | `inherit` |


---

## Ciclo de Execução da Esteira (Passo a Passo)

### 🧠 Etapa 0: Ideação, Entrevista Crítica & Blindagem de Escopo (Tech Lead + Desenvolvedor)
1. O desenvolvedor traz a ideia, história, DoR ou mockups da feature para o Tech Lead (chat principal).
2. O Tech Lead assume uma postura analítica e provocativa (modo "Grill-me"), sem aceitar premissas incompletas:
   - **Caça de Edge Cases:** Falhas de rede/offline, concorrência, estados vazios (empty state), toques múltiplos e cancelamentos de fluxo.
   - **Questionamento de Regras Incompletas:** Parâmetros mínimos/máximos, regras de cálculo, transições de status e exceções de negócio.
   - **Propostas Técnicas e UX:** Sugestões de cache otimista (TanStack Query), persistência local (MMKV), RLS no Supabase e feedback visual (Toasts/Modais).
3. O desenvolvedor e o Tech Lead debatem e alinham as decisões finais diretamente no chat.
4. **Gatilho de Transição:** Somente após o alinhamento completo e o "ok" explícito do desenvolvedor, o Tech Lead compila as decisões e aciona o `spec-agent`.

---

### 🚀 Etapa 1: Formalização da Especificação Técnica SDD (`spec-agent`)
1. O Tech Lead invoca o `spec-agent` (Modelo: `pro`), passando o briefing já blindado na Etapa 0.
2. O `spec-agent`:
   - Analisa o alinhamento consolidado, mockups e o banco Supabase (`.sdd/database/schema.sql`).
   - Cria o diretório `.sdd/features/<nome_da_feature>/` com os 4 arquivos iniciais:
     - `1.spec.md`: Arquitetura, motivação, branch git, rotas Expo Router e estratégia TanStack/Zustand.
     - `2.business_rules.md`: Casos de uso `UC01...`, cenários BDD Gherkin (`Given/When/Then`) e matriz de exceções.
     - `3.tdd_plan.md`: Plano de testes unitários com cenários `[TDD-01...]` e asserções `expect(...)`.
     - `4.tasks.md`: Checklist estruturado de sub-tarefas com checkboxes `[ ]`.
   - Verifica impactos no `.sdd/COMPONENTS_CATALOG.md` e `.sdd/pages/`.
3. Entrega o pacote de especificação validado para o Tech Lead.


---

### 💻 Etapa 2: Implementação Isolada & TDD (`coder-agent`)
1. O Tech Lead invoca o `coder-agent` no modo `Workspace: 'branch'` (criando uma branch git isolada para proteger o código principal).
2. O `coder-agent`:
   - Lê os arquivos `1.spec.md`, `2.business_rules.md`, `3.tdd_plan.md` e as regras de código (`01-standards.md`, `02-architecture-mvvm.md`).
   - Implementa a camada **Model/Service**: serviços Supabase (`src/services/`) e stores Zustand (`src/store/`).
   - Implementa a camada **ViewModel**: custom hook em `src/screens/<feature>/use<Feature>ViewModel.ts` com validação Zod/React Hook Form.
   - Implementa a camada **View**: componente visual em `src/screens/<feature>/<feature>.view.tsx` estilizado com NativeWind (usando estritamente template strings `` className={`...`} ``).
   - Implementa os **Testes Unitários**: `src/screens/<feature>/use<Feature>ViewModel.test.ts`.
   - Executa `yarn test` e valida que todos os testes da feature passam (PASS 100%).
3. Notifica o Tech Lead que a implementação na branch está concluída.

---

### 🔍 Etapa 3: Revisão Dupla Especializada (Dual-Gate) & Cross-Check Anti-Alucinação
1. O Tech Lead invoca simultaneamente (em paralelo no mesmo `git diff`):
   - **`qa-reviewer`**: Audita conformidade funcional com `2.business_rules.md`, BDD Gherkin, tratamento de offline, empty states, concorrência e múltiplos toques.
   - **`tech-reviewer`**: Audita pureza de MVVM, NativeWind template strings, `?.`, ausência de `console.log` e vazamentos de memória (cleanup em `useEffect`/listeners).
2. **Princípio do Ônus da Prova (Anti-Alucinação):**
   - Ambos os revisores são terminantemente proibidos de levantar acusações vagas ou alucinações sem prova.
   - Todo apontamento de erro bloqueante (🔴) **DEVE conter**:
     1. Cenário de Entrada exato (payload, ação ou estado);
     2. Arquivo e Linha do código afetada;
     3. Comportamento quebrado comprovável.
   - Se um revisor não conseguir construir um cenário concreto reproduzível que quebre a aplicação, ele é obrigado a aprovar.
3. **Cross-Check & Filtragem de Falsos Positivos pelo Tech Lead:**
   - O Tech Lead recebe os relatórios de ambos os revisores e atua como juiz técnico:
     - Se o `qa-reviewer` apontar um suposto bug que já está protegido por outra guarda no código, o Tech Lead descarta a alucinação (falso positivo).
     - Se o apontamento for comprovado e reproduzível, ele é mantido como bloqueante.
4. **Regra do Veto Mútuo & Loop de Correção:**
   - **Para aprovar, ambos os revisores devem emitir `🟢 APROVADO` (com os falsos positivos descartados pelo Tech Lead).**
   - Se houver qualquer bloqueante real confirmado:
     - O Tech Lead consolida a lista precisa e envia ao `coder-agent` via `send_message`.
     - O `coder-agent` aplica a correção na branch e a dupla reavalia.
   - Após aprovação unânime, o Tech Lead gera o consolidado em `.sdd/features/<nome_da_feature>/5.regression_audit.md`.


---

### 📚 Etapa 4: Documentação, Integração e Fechamento (`doc-agent`)
1. Com o código aprovado, o Tech Lead invoca o `doc-agent` (Modelo: `flash_lite`).
2. O `doc-agent`:
   - Gera o arquivo `.sdd/features/<nome_da_feature>/6.walkthrough.md` com os logs dos testes PASS 100%, resumo da entrega e passos de QA.
   - Atualiza o `.sdd/pages/<pagina>.md` correspondente à tela alterada.
   - Registra novos componentes ou modais no `.sdd/COMPONENTS_CATALOG.md`.
   - Atualiza o `PROGRESS.md` e o checklist no `.sdd/features/<nome_da_feature>/4.tasks.md`.
   - Atualiza o `.sdd/state_handoff.md` registrando a conclusão da feature.
3. O Tech Lead realiza o merge da branch para a branch de desenvolvimento e notifica o usuário com o resumo consolidado da entrega.
