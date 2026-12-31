# Catálogo de Componentes de UI (Design System / connect_service_mobile)

Este catálogo documenta os componentes de interface e padrões visuais já criados no projeto. **A IA DEVE consultar este catálogo antes de criar novos elementos visuais**, garantindo a consistência do Design System e evitando código duplicado.

---

## 🎨 Cores e Temas
- **Hook de Tema:** `useActiveTheme()` em `~/hooks/colorScheme`.
- **Tokens Principais:**
  - `colors.surface`: Fundo de telas e modais (`#FFFFFF` ou tema escuro).
  - `colors.ink`: Texto principal / títulos.
  - `colors.muted`: Subtítulos, placeholders e ícones secundários.
  - `colors.tabBar`: Cor primária da marca (botões principais, destaques).
  - `colors.accent`: Botões de ações de apoio.

---

## 📝 Componentes de Formulário e Entrada

### 1. `TextInputComponent`
- **Caminho:** `~/components/inputs/textInput/CustomTextInput.view`
- **Uso:** Integrado com `react-hook-form` (`FormProvider`).
- **Máscaras:** `maskType` aceita `phone`, `date` e `currency`. `phone` formata fixo e celular e retira o +55 colado.
- **Fora de formulário:** sem `FormProvider`, use `value` e `onChangeText`.
- **Props Notáveis:** `name`, `label`, `placeholder`, `keyboardType`, `rightIcon`, `containerClass`, `editable`.
- **Exemplo:**
  ```tsx
  <TextInputComponent
    name="email"
    label="Email"
    placeholder="Digite seu email"
    keyboardType="email-address"
    autoCapitalize="none"
  />
  ```

### Fotos: `CircularImageInput`
- **Caminho:** `~/components/inputs/circularImageInput/CircularImageInput.view`
- **Bloqueio:** `disabled` impede escolher, trocar e remover a foto (use durante o envio).
- **Uso:** Escolher, trocar e remover uma foto redonda. `onChangeImage(uri, base64?)`: use o base64 para enviar ao Storage.

### Seção que abre e fecha: `MoreDropdown`
- **Caminho:** `~/components/moreDropdown/MoreDropdown.view`
- **Uso:** Seções de "Mais". `isOpen` e `onPress` ficam no ViewModel; `badge` mostra um aviso curto, visível também fechada.
- **Atenção:** o conteúdo continua montado quando fechado. Abra modais fora dele.

### Botão de salvar: `SaveButton`
- **Caminho:** `~/components/saveButton/SaveButton.view`
- Mostra o carregamento e bloqueia enquanto grava (`isSaving`, `disabled`).

### Falha ao carregar: `RetryMessage`
- **Caminho:** `~/components/retryMessage/RetryMessage.view`
- Mensagem com "Tentar novamente".

### Agendamento: `AppointmentCard` e `FutureAppointments`
- **Caminhos:** `~/components/appointmentCard/Appointment.view` e `~/components/futureAppointments/FutureAppointments.view`
- O card abre os detalhes ao tocar. `FutureAppointments` lista os que impedem desativar ou excluir, e os afetados por folga ou horário (`show` recebe o filtro).

### Pergunta em alerta: `askConfirmation`
- **Caminho:** `~/utils/confirm`. Devolve `true` só se a pessoa confirmar. `askChoice` oferece até duas opções além de desistir.

### Agenda da Home: `DayAgenda`, `AgendaFilterBar` e `ModalAgendaFilter`
- **Caminhos:** `~/components/dayAgenda/DayAgenda.view`, `~/components/agendaFilter/AgendaFilterBar.view` e `~/components/modals/modalAgendaFilter/ModalAgendaFilter.view`
- Um dia que abre com seus agendamentos; o botão de filtro com as etiquetas ativas; a janela de filtros, aberta com `openModal('FILTER')`. Os três leem `useAgendaList`.

### Conteúdo que abre animado: `Collapse`
- **Caminho:** `~/components/collapse/Collapse.view`. Recebe `isOpen` e anima a altura. Sem título próprio, diferente do `MoreDropdown`.

### Opção em linha: `Chip`
- **Caminho:** `~/components/chip/Chip.view`. Uma opção selecionável entre poucas.

### Puxar para atualizar: `usePullToRefresh`
- **Caminho:** `~/hooks/usePullToRefresh`. Recebe a função de busca e devolve `isRefreshing` e `onRefresh` para o `RefreshControl`. Nunca ligar a rodinha com o `isLoading` do store: em busca automática ela fica presa no iPhone.

### Link da página: `useBookingLink`
- **Caminho:** `~/hooks/useBookingLink`. Copia, compartilha e abre o link; quando não dá, avisa o motivo. O endereço é montado só em `~/utils/bookingLink`.

### Pergunta com opções: `OptionGroup`
- **Caminho:** `~/screens/more/bookingRules/OptionGroup.view`. Título, ajuda e uma linha de `Chip`, com escolha única ou múltipla.

### Semana com expediente e intervalo: `WeekEditor`
- **Caminho:** `~/screens/more/hours/WeekEditor.view`, com o rascunho de `useWeekDraft`
- Usado pela empresa e por cada profissional; a validação é recebida pelo rascunho.

### 2. `FormScrollContainer`
- **Caminho:** `~/components/formScroll/FormScrollContainer`
- **Uso:** Container com scroll responsivo que trata automaticamente o teclado (`KeyboardAvoidingView`).
- **Exemplo:**
  ```tsx
  <FormScrollContainer contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24 }}>
    {/* Conteúdo do formulário */}
  </FormScrollContainer>
  ```

---

## 🪟 Sistema Global de Modais (`Modalize`)

Todas as modais da aplicação usam o `react-native-modalize` e são gerenciadas centralizadamente pelo **`GlobalModalManager`** (`~/components/modals/GlobalModalManager.tsx`).

### Modais Registradas:
1. **`SERVICE` (`ModalNewService`)**: Cadastro/Edição de Serviço.
2. **`CLIENT` (`ModalNewClient`)**: Cadastro/Edição de Cliente. Dados: `{ client?, onClientCreated? }`; com `client`, edita.
   - **`CLIENT_PROFILE` (`ModalClientProfile`)**: Perfil do cliente em tela cheia. Dados: `{ client }`.
3. **`SELECT_DATE_TIME` (`ModalSelectDateTime`)**: Seleção de Data e Hora no calendário.
4. **`EMPLOYEE` (`ModalNewEmployee`)**: Cadastro de profissional (nome, telefone e foto); ao salvar, abre a tela dele.
5. **`RECOVER_PASSWORD` (`ModalRecoverPassword`)**: Solicitação de recuperação de senha.

### Como abrir uma modal via ViewModel:
```typescript
useModalStore.getState().openModal('RECOVER_PASSWORD', { optionalData });
```

---

## 🔔 Sistema Global de Feedback (`ToastContainer`)

Notificações flutuantes animadas no topo da tela com suporte a **4 variantes (`error`, `success`, `warning`, `info`)**, temas **Light/Dark**, **tempo customizável**, **título + descrição**, **ícone no canto esquerdo** e **ação de clique (`onPress`)**.

### Como disparar um Toast em qualquer ViewModel, Hook ou utilitário:
```typescript
import { toast } from '~/store/useToastStore';
import { mapSupabaseAuthError } from '~/utils/errorMapper';

// Exemplo 1: Toast de erro amigável com tradução de erro do Supabase
const mapped = mapSupabaseAuthError(error);
toast.error(mapped.description, { title: mapped.title });

// Exemplo 2: Toast de sucesso com tempo e callback de clique
toast.success('Perfil atualizado com sucesso!', {
  title: 'Sucesso',
  duration: 3000,
  onPress: () => router.push('/profile'),
});

// Exemplo 3: Toast de informação com ícone customizado
toast.info('Seu link de confirmação foi enviado por e-mail.', {
  title: 'Verifique sua Caixa de Entrada',
  duration: 6000,
});
```

---

## 🖼️ Ícones e Recursos Vetoriais (SVG)
- **Caminho:** `~/assets/svg/`
- **Logo:** use `<Logo width height />` de `src/components/logo/Logo.view.tsx`, que troca a versão no tema escuro. Não importe `LogoConnect.svg` direto.
- **Texto sobre cor escolhida pelo usuário** (ex.: cor do serviço): use `readableOn(cor)` de `src/utils/contrast.ts`.
- **Ícones disponíveis:** `LogoConnect.svg`, `Eye.svg`, `CloseEye.svg`, `GoogleLogo.svg`, `Close.svg`, `Check.svg`, `Notification.svg`, etc.

---

## 👤 Clientes
- **`CardClient`** (`~/components/cardClient/CardClient.view`): card da lista, com `onPress`, `onWhatsApp` e `onCall`.
- **`~/utils/phone`**: `normalizePhone` (gravar e comparar), `formatPhone` (exibir) e `isValidPhone`.
- **`~/utils/birthDate`**: `isValidBirthDate` e `calculateAge`.
- **`~/utils/contact`**: `openWhatsApp` e `openPhoneCall`, com aviso ao usuário se falhar.

---

## 🔐 Conta
- **`ActionButton`** (`~/components/buttons/ActionButton.view`): botão de largura total (`primary`, `outline`, `danger`), com `isLoading` e `disabled`.
- **`useAccountAccess`** (`~/hooks/useAccountAccess`): quais telas a conta pode abrir agora. Tela nova que exige sessão e fica fora de `(private)` entra no `Stack.Protected` de `src/app/_layout.tsx`.
- **`~/store/accountEntry`**: `checkAccount` e `openAccount`, a única regra de destino. Não navegue para a Home por outro caminho ao entrar na conta.
