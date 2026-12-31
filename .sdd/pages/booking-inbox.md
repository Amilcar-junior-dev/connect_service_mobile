# Contexto da Tela: Avisos da Página (`bookingInbox`)

- **Rota:** `(private)/booking-inbox`, aberta pelo sino da Home
- **View:** `src/screens/bookingInbox/bookingInbox.view.tsx`
- **ViewModel:** `src/screens/bookingInbox/bookingInbox.viewModel.ts`; os avisos ficam em `useBookingInboxStore`
- **Regras completas:** `.sdd/features/pagina-agendamento/app.md`, seção 5

## Comportamentos
- Agendamentos feitos e cancelados pelo cliente na página: últimos 30 dias, até 50, um aviso por agendamento.
- Com dados atuais, marca como visto até o mais novo mostrado. O destaque continua enquanto a tela está aberta.
- Sem internet, mostra os últimos avisos e não marca nada.
- Vazia: oferece compartilhar o link ou, com a página desligada, abre a seção em "Mais".

## 📜 Histórico de Atualizações
- 28/12/2026 - Criação da tela.
