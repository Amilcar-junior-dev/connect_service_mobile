# Planos e recursos: rascunho

**Situação:** adiado pelo desenvolvedor em 22/12/2026. Fica para depois do app funcional. Antes de programar, vira uma feature própria com spec completa.

Enquanto isso, todos os recursos ficam liberados e o app não menciona planos.

## Solução prevista
```sql
plans(id text pk, name text, active boolean)
plan_features(plan_id fk, feature_key text, enabled boolean, max_items integer null, pk(plan_id, feature_key))
company_plans(company_id uuid pk fk, plan_id text fk, updated_at timestamptz)
company_has_feature(p_company uuid, p_feature text) returns boolean
```
- Tabela própria para o plano: o dono pode editar `companies`, então o plano não pode ficar nela.
- O app **só lê** as três tabelas. Plano é alterado apenas no painel do Supabase.
- Um gatilho cria a linha `free` para cada empresa nova; a migration cria para as existentes.
- Na V1, `free` libera todos os recursos existentes, sem limite (`max_items` nulo).
- App: `planService`, `usePlanStore` (cache no MMKV, limpo ao sair) e `useFeature(key)`, que devolve `{ enabled, maxItems, isLoaded }`.
- No banco, a política de gravação de cada recurso controlado também chama `company_has_feature`; no início, só `employees` (`team`).
- Componente `LockedFeature`: cadeado e explicação, sem botão de compra.
- Chaves iniciais: `online_booking`, `team`, `recurring_appointments`, `whatsapp_reminder`.

## Regras previstas
(numeração antiga, da `base-v1`)

| ID | Regra | Prova ou resposta |
|---|---|---|
| AC12 | Empresa nova ou existente tem o plano `free` | manual, no banco de teste |
| AC13 | O dono não consegue mudar o próprio plano pela API | manual, no banco de teste |
| AC14 | Recurso desligado aparece bloqueado, com explicação | teste |
| ERR-BAS-03 | Plano não carrega e não há cache | Recursos seguem liberados na tela; o banco continua decidindo |

### UC04: recurso fora do plano
```gherkin
Dado que o recurso "team" está desligado no plano da empresa
Quando o dono abre a área da equipe
Então vê o cadeado e a explicação
E uma tentativa de gravação direta é recusada pelo banco
```
### UC05: abrir sem internet
```gherkin
Dado que o plano já foi carregado antes
Quando o app abre sem internet
Então vale o último plano salvo no aparelho
```

## Testes previstos
| ID | Dado | Quando | Então | Cobre |
|---|---|---|---|---|
| TDD-16 | plano com `team` desligado | `useFeature('team')` e `LockedFeature` | `enabled` falso; cadeado e texto na tela | AC14, UC04 |
| TDD-17 | cache salvo e busca com erro | abrir o app | mantém o plano do cache | UC05 |
| TDD-18 | sem cache e busca com erro | `useFeature` | `enabled` verdadeiro e `isLoaded` falso | ERR-BAS-03 |
