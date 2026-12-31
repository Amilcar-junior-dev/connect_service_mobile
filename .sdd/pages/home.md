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

3. **Agenda do dia (24/12/2026, regras em `.sdd/features/agendamentos/`):**
   - Mostra só o dia tocado e marca os dias com atendimento. O "+" do dia abre um agendamento novo nessa data.
   - "Para concluir" lista atendimentos que terminaram e seguem em aberto.
   - O filtro por profissional aparece com mais de um ativo e vale também para o resumo.
   - `AgendaSummary`, no topo, mostra quantidade e valor previsto de dia, semana ou mês, e pode esconder valores.
   - Atualiza ao voltar para o app, ao puxar a lista e depois de cada gravação. Sem internet, mostra a última agenda salva.

---

## 📜 Histórico de Atualizações
- 24/12/2026 - Agenda do dia, resumo, filtro e atalho de agendamento.
- **2026-08-23**: Mapeamento inicial da tela principal privada (Home/Dashboard).
