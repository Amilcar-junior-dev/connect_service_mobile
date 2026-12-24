---
trigger: always_on
---

# Trilhas de Trabalho

Antes de alterar código, escolha a trilha, diga qual é e por quê em uma frase. O desenvolvedor pode trocar.

| Trilha | Quando usar | Processo |
|---|---|---|
| **Rápida** | Texto, cor, espaçamento, bug simples e localizado | Corrigir → `yarn verify` → resumo. Se mudar lógica: teste do caso corrigido e revisão independente curta |
| **Média** | Comportamento novo ou alterado em um módulo existente | Plano curto no chat → ok do desenvolvedor → código e testes → `yarn verify` → um revisor independente |
| **Completa** | Tela, módulo ou fluxo novo; mudança em vários módulos | Skill `build-feature`: entrevista, spec, código, QA e revisor técnico, documentação |

## Nunca pela rápida
Mesmo que a mudança pareça pequena, use no mínimo a média para:
- login, sessão, permissões e dados de outra conta;
- banco, migrations, RLS e Storage;
- exclusão ou perda de dados;
- pagamentos e valores;
- cálculo de horários e conflitos de agenda;
- o próprio harness (`AGENTS.md`, `.agents/`, `scripts/verify*`, hooks e GitHub Actions).

## Regras das trilhas
- **Na dúvida entre duas, use a mais completa.**
- Se a tarefa crescer no caminho, pare, avise e troque de trilha.
- Se a mudança afeta um critério de uma feature com `provas.json`, atualize a spec e a prova em qualquer trilha.
- Teste no aparelho é do desenvolvedor: entregue um roteiro curto do que testar quando a mudança for visível.
