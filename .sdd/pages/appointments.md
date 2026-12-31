# Contexto da Tela: Novo e Editar Agendamento (`appointments`)

- **Rotas:** `(private)/(tabs)/appointment` (novo) e `(private)/booking/edit/[id]` (edição, com o mesmo formulário)
- **View:** `src/screens/appointments/appointments.view.tsx`
- **ViewModel:** `src/screens/appointments/appointmentsViewModel.ts`
- **Schema:** `src/screens/appointments/appointmentScreen.scheme.ts`
- **Escolha de horário:** `src/components/modals/modalSelectDateTime/`, com as regras de `src/utils/availability.ts`
- **Regras completas:** `.sdd/features/agendamentos/`

## Comportamentos
- Só aparecem profissionais ativos que fazem todos os serviços; o único apto já vem escolhido.
- Horário ocupado explica o motivo e não pode ser marcado. Intervalo, folga e fora do expediente pedem confirmação.
- Ao salvar, o dia é buscado de novo; o banco faz a conferência final.
- O valor acompanha a soma dos serviços até ser ajustado.
- Repete toda semana, a cada 15 dias ou todo mês, por até 6 meses. Datas com problema aparecem antes de gravar (`resolveSeries.ts`), e o banco grava todas ou nenhuma.
- Ao editar uma repetição, pergunta se muda só este ou este e os próximos.
- Na edição, serviços já marcados mantêm preço e duração do dia da marcação.

## Rascunho (31/12/2026, regras em `.sdd/features/melhorias-agenda/`)
- Só ao criar. O que foi preenchido fica gravado no aparelho (`useDraftStore`) e volta ao reabrir o app, por até 24 horas.
- "Limpar", no título, aparece com algo preenchido e confirma antes.
- O "+" com rascunho pergunta: Continuar, Começar outro ou Cancelar (`openNewAppointment`).
- 10 minutos depois de sair sem salvar, avisa uma vez (`draftReminder.ts`): alerta do app, se ele estiver aberto; notificação do celular, se não estiver.
- Os ids de envio ficam no rascunho: repetir um envio sem resposta não duplica.
- A edição não usa rascunho.

## 📜 Histórico de Atualizações
- **2026-08-23**: Mapeamento inicial.
- 22/12/2026 - A tela passa a buscar clientes e serviços ao abrir.
- 24/12/2026 - Gravação no Supabase, profissional, horários reais, valor ajustável e edição. Saem lembrete e repetição.
- 31/12/2026 - Rascunho, "Limpar" e aviso de agendamento não salvo.
- 24/12/2026 - Repetição ao criar e mudança em conjunto ao editar.
