# Contexto da Tela: Home / Dashboard (`HomeView`)

## 📌 Identificação e Rota
- **Rota no Expo Router:** `(private)/(tabs)/home` (Entrada da área privada autenticada)
- **View (`.view.tsx`):** `src/screens/home/home.view.tsx`

---

## 🧩 Componentes Utilizados na Tela

### Componentes de UI e Animações:
- **`LinearGradient`** (`expo-linear-gradient`): Gradiente de fundo suave utilizando as cores do tema ativo (`accent` para `surface`).
- **`TopSheet`** (`~/components/topSheet/topSheet.view`): Painel superior expansível e retrátil animado com Reanimated, exibindo informações da conta/estabelecimento do usuário.
- **`ExpandableCalendarScreen`** (`~/components/calendar/ExpandableCalendar.view`): Calendário expansível e interativo para navegação entre dias e semanas.
- **`FloatingMenu`** (`~/components/floatingMenu/FloatingMenu.view`): Menu de ações rápidas flutuante na parte inferior da tela.

---

## ⚖️ Regras de Negócio e Comportamentos da Tela

1. **Navegação Protegida (Área Privada):**
   - Acessível apenas se houver sessão de usuário ativa salva na store `useAuthStore`.
   - Se o token expirar ou for nulo, o layout privado redireciona automaticamente para `(public)/login`.

2. **Animação Interativa do TopSheet:**
   - Controlada por valores compartilhados de Reanimated (`useSharedValue` e `useAnimatedStyle`).
   - Ajusta a posição `translateY` dinamicamente entre a altura expandida (`EXPANDED_HEIGHT`: 25% da tela) e recolhida (`COLLAPSED_HEIGHT`: 110px).
   - O conteúdo do calendário acompanha suavemente a transição do painel superior.

---

3. **Agenda (24/12/2026, regras em `.sdd/features/agendamentos/`; vários dias, filtro e olho em 31/12/2026, regras em `.sdd/features/melhorias-agenda/`):**
   - Cada dia é um dropdown (`DayAgenda`). O tocado vem primeiro e aberto; abaixo, fechados, os seguintes com agendamento até domingo. "Ver próxima semana" soma 7 dias, até 8 semanas a mais. O "+" de cada dia abre um agendamento novo nessa data.
   - O calendário marca os dias com atendimento.
   - "Para concluir" lista atendimentos que terminaram e seguem em aberto.
   - Um botão na linha "Agenda" abre a janela de filtros (`ModalAgendaFilter`): profissional, situação e origem. Os ativos viram etiquetas com X. Profissional vale também para resumo, pendências e dias marcados; situação e origem, só para a lista. Os filtros não são gravados.
   - `AgendaSummary`, no topo, mostra quantidade e valor previsto de dia, semana ou mês.
   - O olho fica ao lado do sino e esconde todos os valores da Home. A escolha é gravada no aparelho.
   - Atualiza ao voltar para o app ou para a Home, a cada 1 minuto com ela aberta, ao puxar a lista e depois de cada gravação. A rodinha só aparece ao puxar. Sem internet, mostra a última agenda salva.

---

4. **Sino (28/12/2026):**
   - Mostra quantos avisos da página ainda não foram vistos ("9+" acima de 9) e abre `booking-inbox`.
   - Busca junto com a agenda.

---

## 📜 Histórico de Atualizações
- 31/12/2026 - Vários dias, janela de filtros e olho no cabeçalho.
- 29/12/2026 - Busca a cada 1 minuto; rodinha só ao puxar.
- 28/12/2026 - Sino dos avisos da página; o topo ganhou ViewModel próprio.
- 24/12/2026 - Agenda do dia, resumo, filtro e atalho de agendamento.
- **2026-08-23**: Mapeamento inicial da tela principal privada (Home/Dashboard).
