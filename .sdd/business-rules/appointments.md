# Regras de Negócio: Agendamentos

Fonte completa: `.sdd/features/agendamentos/`. Resumo:

- Todo agendamento tem cliente, profissional, serviços, data e hora.
- Não se marca em dia passado, e o atendimento termina no mesmo dia. Hoje, qualquer hora vale.
- Horário ocupado não pode ser marcado: é preciso remarcar ou cancelar antes. Intervalo, folga e fora do expediente só com confirmação do dono.
- Situações: pendente, confirmado, concluído, cancelado e não compareceu. As duas últimas liberam o horário e saem do valor previsto.
- Agendamento não é excluído, só cancelado. Fora de aberto, só pode ser desfeito.
- Preço, nome e duração dos serviços ficam copiados do dia da marcação.
- Profissional e cliente com agenda futura não podem ser desativados ou excluídos.
