# Contexto da Tela: Detalhes do Agendamento (`booking`)

- **Rota:** `(private)/booking/[id]`
- **View:** `src/screens/booking/booking.view.tsx`
- **ViewModel:** `src/screens/booking/booking.viewModel.ts`; a busca fica em `useBooking.ts`
- **Regras completas:** `.sdd/features/agendamentos/`

## Comportamentos
- Em aberto: concluir (valor e forma de pagamento opcional), editar, não compareceu e cancelar.
- Concluído, cancelado ou falta: só desfazer. Se o horário já foi ocupado, explica e não desfaz.
- Sem internet, mostra os últimos dados salvos e desativa as ações.
- Vindo da página: etiqueta "Pelo link", nome informado, observação, resposta e pagamento previsto, que já vem marcado ao concluir.
- Desfazer um cancelamento feito pelo cliente pede confirmação.
- Se outro aparelho mudou a situação, avisa e recarrega.

## 📜 Histórico de Atualizações
- 28/12/2026 - Dados do agendamento feito pela página.
- 24/12/2026 - Criação da tela.
- 24/12/2026 - Cancelar só este ou este e os próximos da repetição.
