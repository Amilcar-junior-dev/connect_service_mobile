# Estado atual do projeto

> Única fonte sobre progresso. Mantenha curto: substitua o que mudou, não acumule histórico.
> **Atualizado em:** 31/12/2026. Baseado em leitura do código e execução de testes. Estrutura do Supabase real conferida por exportação; Clientes foi testado no app pelo desenvolvedor.

## Agora

- **Trabalho atual:** Conta, entrega 1 (entrada certa e exclusão com 30 dias), branch `feat/conta`: programada em 31/12/2026, na branch. Migration aplicada e app testado pelo desenvolvedor em 31/12/2026. Falta publicar a função `limpar-contas` (AC16). Passo a passo em `.sdd/features/conta/publicar-limpeza.md`.
- **Melhorias da agenda:** programadas, aprovadas pelos revisores e testadas pelo desenvolvedor em 31/12/2026, na `Developer` e na `main`.
- **Página de agendamento:** banco, site e app programados, revisados e na `main`; migrations aplicadas em 29/12/2026. Em teste pelo desenvolvedor; site não publicado.
- **Agendamentos, entrega 2:** na `main`, com migration aplicada em 29/12/2026; em teste pelo desenvolvedor.
- **Git:** tudo até as melhorias da agenda está na `Developer` e na `main`.
- **Base da V1:** concluída, revisada e testada pelo desenvolvedor.
- **Configurações e horários:** concluído; migration aplicada e app testado pelo desenvolvedor em 24/12/2026.
- **Equipe:** migration aplicada e app testado pelo desenvolvedor em 24/12/2026.
- **Testes do desenvolvedor:** em andamento, na ordem de `.sdd/TESTES_PENDENTES.md`. Só o banco (passos 1 a 3) está confirmado.
- **Etapa 2 (site):** aprovada e programada em `web/` em 28/12/2026, sem publicação. Conferida no navegador com Postgres local e aprovada pelos revisores técnico (2ª rodada) e de QA (3ª rodada). Na hospedagem: reprovar a geração do site sem o endereço do banco.
- **Etapa 3 (app):** programada em 28/12/2026, aprovada pelos revisores técnico e de QA na 2ª rodada. Conferida no simulador com servidor falso, nunca com o banco real. Observação da QA: a Home mostra o indicador de atualização a cada volta; ver no aparelho se incomoda.
- **Próximo passo:** o desenvolvedor publica a função `limpar-contas`; depois, o módulo Planos. Google e Apple em espera por decisão do desenvolvedor em 31/12/2026, com o botão fora da tela; o código por e-mail espera domínio e serviço de e-mail. Em paralelo, o desenvolvedor informa, da página de agendamento e da entrega 2, o que passou e o que falhou; corrigir as falhas e só então registrar as provas. Commit e push só com pedido dele. Para publicar a página, falta o domínio. Critérios só de banco seguem sem prova em `provas.json`, porque o `verify` não aceita teste de banco.

## Harness

- [x] Fase 1: base comum (`AGENTS.md`, regras unificadas, versionamento)
- [x] Fase 2: `verify` e pre-push funcionando localmente; GitHub Actions criado, ainda não executado no GitHub
- [x] Fase 3: skills em `.agents/skills/` (com links em `.claude/skills/`), três trilhas e `yarn review:pack`; reconhecidas pelo Claude; falta testar no Codex
- [x] Skill `publicar`: PR, `verify` do GitHub e merge feitos pela IA, com uma ordem para a `Developer` e outra para a `main` (31/12/2026)
- [ ] Fase 4: prova real com Clientes, em Claude e Codex

## Módulos

| Módulo | Situação |
|---|---|
| Login, cadastro e onboarding | Integrados ao Supabase; falta o deep link de redefinição de senha (ADR 0003) |
| Serviços | CRUD integrado; commits nesta branch |
| Clientes | **Aprovado**: revisão independente, migration aplicada e teste do desenvolvedor em 22/12/2026 |
| Equipe | Migration aplicada e teste do desenvolvedor em 24/12/2026 |
| Agendamentos | Entrega 1 **aprovada**: revisão, migrations aplicadas e teste do desenvolvedor em 24/12/2026. Entrega 2 programada e com migration aplicada, falta o teste do desenvolvedor |
| Configurações ("Mais") | **Aprovado**: revisão independente, migration aplicada e teste do desenvolvedor |
| Página de agendamento | Banco, site e app programados e revisados, migrations aplicadas; faltam teste do desenvolvedor, domínio e publicação |
| Financeiro | Fora da V1 como tela; só o faturamento do período na Home (decidido em 22/12/2026) |

## Pendências de Clientes

Reprovado em 22/12/2026 por dois revisores independentes, com 16 bloqueantes; o planejamento somou mais dois (C01 a C18), em `.sdd/features/clients-crud/5.regression_audit.md`.

- [x] Plano aprovado pelo desenvolvedor em 22/12/2026; specs atualizadas antes do código
- [x] C01 a C18, R01 a R06, V01 a V04 e W01 a W03 corrigidos, com 32 dos 39 critérios provados por teste
- [x] `6.walkthrough.md` reescrito, com roteiro de teste e de migration
- [x] Revisão independente aprovada na quinta rodada (código e provas automáticas)
- [x] Migration aplicada e 7 critérios manuais confirmados pelo desenvolvedor em 22/12/2026

## Pendências gerais

- [ ] Expediente com hora fora de faixa (ex.: 99) já gravado no banco é aceito pelo app e pela página; corrigir os dois juntos (`readWeekHours` e `page_range`)
- [ ] Fotos de clientes abrem para quem tiver o endereço exato; avaliar bucket privado antes do lançamento
- [x] Serviços: gravação entre contas corrigida e aprovada na revisão (AC15 de `services-crud`)
- [ ] Serviços: dá para fechar a janela durante o salvamento, e mudanças feitas nesse intervalo são ignoradas (mesmos casos de V01 e W01 em Clientes)
- [ ] Serviços: criar `provas.json`; a feature ainda é tolerada como legado
- [ ] Classes de estilo que não existem em `Button.tsx`, `CardService.view.tsx` e `ModalNewService.view.tsx` (toleradas em `colors.test.ts`)
- [ ] Conferir no painel do Supabase se a confirmação de e-mail está desligada: ligada, cadastrar um e-mail existente não mostra "já cadastrado"
- [ ] Legado tolerado pelo `verify` em `scripts/verify-baseline.json`: 132 problemas (só pode diminuir)
- [ ] `package-lock.json` está quebrado (`npm ci` falha) e sobra ao lado do `yarn.lock`; o CI usa Yarn. Avaliar remover
- [ ] `.env` está versionado; avaliar retirar do Git
- [ ] AJUSTE-001: JSON bruto do Supabase no Toast
- [ ] `README.md` descreve uma fase antiga do projeto

## Ordem sugerida

Harness → Clientes → limpeza no logout e migrations → Configurações e horários → Equipe → Agendamentos e Home → Página de agendamento → Melhorias da agenda → Conta (Google/Apple, senha por link, exclusão) → Planos → Lançamento → Lembretes pelo WhatsApp (depois do lançamento). Acompanhamento em `.sdd/v1/index.html`, página Andamento: ao concluir uma tarefa, atualize `etapas` em `v1.json` e rode `node .sdd/v1/build.mjs`
