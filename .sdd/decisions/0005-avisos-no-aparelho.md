# 0005 - Avisos Gerados no Próprio Aparelho

## Status
- **Aprovada** no produto (D15 de `agendamentos`, 24/12/2026); biblioteca escolhida pela IA na entrega 2.

## Contexto
O dono precisa ser avisado antes de cada atendimento, e o projeto não tem servidor de envio. Alternativas: push com servidor, ou avisos agendados no aparelho.

## Decisão
Usar `expo-notifications` só para avisos locais. O app busca os próximos agendamentos em aberto e refaz os avisos ao abrir, ao voltar para a frente e a cada mudança na agenda.

## Consequências
- Módulo nativo: é preciso recompilar o app (`yarn ios` ou `yarn android`).
- O iPhone guarda até 64 avisos por app; agendamos os 60 mais próximos.
- Mudança feita em outro aparelho só chega aos avisos quando este abrir o app.
- No Android, a hora exata depende da permissão `SCHEDULE_EXACT_ALARM`; sem ela, o aviso pode atrasar.
- Sair da conta apaga os avisos, porque trazem nomes de clientes.
- Push para clientes fica para a etapa de lembretes, com servidor.
