# Testes pendentes do desenvolvedor

> Fila única do que falta testar, na ordem. Cada módulo novo entra no fim. Depois do ok, a prova vai para `provas.json` e o item sai daqui.

## 1. Agendamentos, entrega 2 (repetição, afetados e aviso no celular)
Programada e revisada em 24/12/2026. Fecha AC23 a AC26, UC07 e ERR-AGE-06.

**Banco, nesta ordem, no SQL Editor:**
- [ ] `supabase/migrations/20261227100000_repeticao.sql`, duas vezes. Antes disso, a agenda não atualiza no app novo.
- [ ] `supabase/tests/isolamento.sql`, uma vez: precisa mostrar `ISOLAMENTO OK`. Se houver migration mais nova nesta fila, aplicar todas antes deste passo.

**App:** o simulador iPhone 14 Pro recebeu a versão nova em 24/12/2026; nos outros aparelhos, recompilar com `yarn ios` ou `yarn android`.
- [ ] Marcar toda semana, por um mês, e conferir na agenda
- [ ] Repetir em horário ocupado em uma das datas: o app mostra a data e oferece pular ou trocar o horário
- [ ] Remarcar com "Só este" e com "Este e os próximos"
- [ ] Cancelar com "Este e os próximos"
- [ ] Criar folga em dia com atendimento e ver a lista de afetados; repetir reduzindo o horário de um dia
- [ ] Permitir os avisos, marcar para daqui a 20 minutos: o aviso chega 15 minutos antes, e tocar nele abre o agendamento
- [ ] Desligar e ligar os avisos em "Mais"
- [ ] Ver a repetição e os avisos nos temas claro e escuro
- [ ] Android, se houver aparelho: conferir o ícone do aviso
