# Inventário Prévio de Regressão: Catálogo de Serviços (`services-crud`)

> **Data do Mapeamento:** 17 de Setembro de 2026  
> **Objetivo:** Mapear o comportamento físico, ações de UI, navegações, manipuladores de eventos e dispatches do módulo de Serviços antes da integração final com o Supabase.

---

## 1. Mapeamento de Ações de UI e Eventos (Handlers)

### A. Tela Principal (`src/screens/services/service.view.tsx`)
| Elemento UI | Evento / Handler | Ação / Comportamento Observado |
|---|---|---|
| **Header ("Meus Serviços")** | Renderização | Exibe título da tela centralizado. |
| **ResearchBar** | `onChangeText` / `onFilter` | Filtra em tempo real a lista de serviços exibida com base no nome do serviço ou categoria. |
| **Botão de Adicionar (+)** | `onPress={() => openModal('SERVICE')}` | Dispara o `GlobalModalManager` para abrir o `ModalNewService`. |
| **Botão de Compartilhar Link** | `onPress={handleSharePage}` | Copia o link da página de agendamentos para a área de transferência via `Clipboard.setString` e exibe Alert. |
| **Cabeçalho da Categoria (`Folder`)** | `onPress={toggleFolder}` | Alterna o estado da pasta entre expandida/recolhida, rotacionando a seta e trocando os ícones `FolderClose`/`FolderOpen`. |
| **Card de Serviço (`CardService`)** | `onPress` (se houver) / Exibição | Exibe a cor do serviço, nome, duração formatada em horas/minutos e o preço. |

### B. Modal de Novo Serviço (`ModalNewService.view.tsx`)
| Elemento UI | Evento / Handler | Ação / Comportamento Observado |
|---|---|---|
| **Input Nome do Serviço** | `CustomTextInput` (`service_name`) | Campo de texto obrigatório com validação min 3 caracteres. |
| **Input Descrição** | `CustomTextInput` (`description_service`) | Campo de texto opcional para detalhamento. |
| **Input Valor (Preço)** | `CustomTextInput` (`service_value`) | Campo numérico/moeda para valor do serviço. |
| **Seletor de Duração** | `TimePickerModal` (`time_hours` / `time_minuts`) | Seletor com intervalo de 15 em 15 minutos para definição de duração. |
| **Paleta de Cores** | `selectedColor` | Seleção de cor identificadora para o card de serviço. |
| **Dropdown de Categorias** | `CustomSelectDropdown` | Lista e seleciona a categoria do serviço. |
| **Botão Nova Categoria (`Category.svg`)** | `onPress` | Abre modal Alert nativa com `CustomTextInput` para criar nova categoria. |
| **Botão Salvar Serviço** | `onPress={handleSubmit}` | Valida formulário, converte duração consolidada em minutos, insere registro no Supabase, exibe Toast e fecha modal. |

---

## 2. Dispatches, Navegações e Timers

- **Dispatches de Store:**
  - `useToastStore.getState().showToast(...)`: Dispara notificações flutuantes de sucesso/erro.
  - `serviceCatalogService.fetchServices()`: Invalida e recarrega os dados atualizados do banco.
- **Navegações:**
  - `openModal('SERVICE')` / `closeModal()` via `useModalStore`.
- **Timers / Animações:**
  - Animação de altura na abertura/fechamento das pastas de categorias (`CategoryContainer`) via LayoutAnimation / Reanimated.

---

## 3. Checklist de Verificação Pós-Refatoração
- [ ] Confirmar se o `ResearchBar` continua filtrando os serviços por texto sem congelar a UI.
- [ ] Confirmar se o modal de alerta de criação de nova categoria cadastra e seleciona o item imediatamente.
- [ ] Confirmar se a duração combinada em minutos é salva corretamente no Supabase e convertida de volta na UI.
- [ ] Confirmar se o Toast de sucesso/erro é exibido a cada ação sem chamadas duplicadas.
