# 🧪 Guia Completo de Testes Manuais & Smoke Tests (QA Playbook)
## Módulo: Catálogo de Serviços (`services-crud`)

Este playbook consolida todos os cenários de testes manuais, testes de fumaça (Smoke Tests), testes de borda (Edge Cases) e validações de regressão para homologação do Catálogo de Serviços no aplicativo mobile.

---

## 📋 Sumário dos Cenários de Teste

| ID | Área Funcional | Cenário de Teste | Criticidade |
|---|---|---|---|
| **ST-01** | Listagem | Carregamento inicial e renderização em accordions | Alta |
| **ST-02** | Listagem | Pull-to-Refresh e sincronização remota | Média |
| **ST-03** | Criação | Cadastro de serviço simples (Sem imagem - Opcional) | Alta |
| **ST-04** | Criação / Storage | Cadastro de serviço com foto de capa (Supabase Storage) | Alta |
| **ST-05** | Categorias | Criação de nova categoria inline no dropdown | Alta |
| **ST-06** | Validações | Bloqueio de categoria duplicada (Case-insensitive) | Média |
| **ST-07** | Validações | Bloqueio de preço zerado (`R$ 0,00`) e negativos | Alta |
| **ST-08** | Validações | Bloqueio de duração zerada (`0h 0m`) | Alta |
| **ST-09** | Validações | Bloqueio de duração superior a 12 horas (> 720m) | Média |
| **ST-10** | Edição | Abertura ao tocar no card e pré-carregamento dos campos | Alta |
| **ST-11** | Edição | Atualização de dados cadastrais (Nome, Preço, Duração) | Alta |
| **ST-12** | Edição / Imagem | Troca de foto de capa vs Manutenção de foto existente | Alta |
| **ST-13** | Edição / Imagem | Remoção da foto de capa na edição | Média |
| **ST-14** | Exclusão | Exclusão de serviço (Soft-Delete) com confirmação | Alta |
| **ST-15** | Categorias | Renomeação de categoria existente | Média |
| **ST-16** | Categorias | Exclusão de categoria com reatribuição para "Outros" | Alta |
| **ST-17** | Categorias | Imutabilidade e proteção da categoria padrão "Outros" | Alta |
| **ST-18** | Busca | Filtragem em tempo real e estado vazio (`ResearchBar`) | Alta |
| **ST-19** | Compartilhamento | Botão "Copiar Link" do card com slug dinâmico da empresa | Média |
| **ST-20** | Compartilhamento | Botão de compartilhamento geral da página de agendamento | Média |
| **ST-21** | Concorrência | Proteção contra cliques múltiplos (`isSubmitting`) | Média |

---

## 📝 Passo a Passo Detalhado dos Cenários

---

### `ST-01` - Carregamento Inicial e Renderização em Accordions
- **Pré-condição:** Usuário autenticado como dono de empresa no app.
- **Passos:**
  1. No menu inferior ou navegação, acesse a tela **Serviços** (`/services`).
  2. Observe a listagem.
- **Resultado Esperado:**
  - A tela exibe o título *"Meus Serviços"*.
  - Os serviços são carregados do Supabase e agrupados em pastas (accordions) por categoria.
  - Ao lado de cada categoria é exibida a contagem correta (ex: *"Barbearia (3)"*).
  - Tocar no header da categoria expande e colapsa a lista com animação fluida e rotação da seta.

**PASSED** 

---

### `ST-02` - Pull-to-Refresh e Sincronização Remota
- **Pré-condição:** Estar na tela de Serviços.
- **Passos:**
  1. Puxe a lista de serviços para baixo até o indicador de refresh nativo aparecer.
  2. Solte a rolagem.
- **Resultado Esperado:**
  - O indicador de carregamento gira e desaparece após a busca.
  - A lista é sincronizada com os dados mais recentes do Supabase sem travar a interface.

**PASSED**   

---

### `ST-03` - Cadastro de Serviço Simples (Sem Imagem - Opcional)
- **Pré-condição:** Estar na tela de Serviços.
- **Passos:**
  1. Toque no botão circular `+` ao lado da barra de pesquisa.
  2. Verifique o título *"Novo Serviço"* na modal.
  3. Preencha:
     - **Nome:** `"Corte Clássico"`
     - **Descrição:** `"Corte na tesoura e máquina"`
     - **Categoria:** Selecione uma categoria existente.
     - **Horas:** `0` | **Minutos:** `45`
     - **Valor:** `R$ 45,00`
     - **Cor:** Escolha uma cor na paleta.
  4. Deixe a foto de capa vazia.
  5. Toque em *"Salvar Serviço"*.
- **Resultado Esperado:**
  - Toast de sucesso: *"Serviço cadastrado com sucesso!"*.
  - A modal fecha suavemente.
  - O serviço aparece instantaneamente na pasta correspondente com o badge de cor e sem imagem (ícone padrão).

**PASSED**   

---

### `ST-04` - Cadastro de Serviço com Foto de Capa (Supabase Storage)
- **Pré-condição:** Estar na modal de Novo Serviço.
- **Passos:**
  1. Preencha os campos obrigatórios (Nome, Descrição, Categoria, Duração e Preço).
  2. Na seção "Imagem de capa", toque no botão da lupa/câmera.
  3. Escolha uma foto válida da galeria (até 5MB).
  4. Verifique a miniatura e o card de prévia renderizando a imagem.
  5. Toque em *"Salvar Serviço"*.
- **Resultado Esperado:**
  - O botão entra em estado *"Salvando..."* com `ActivityIndicator`.
  - O arquivo é enviado para o bucket `company-assets` no Supabase Storage (com conversão via `ArrayBuffer`).
  - O serviço é salvo com a URL pública HTTPS definitiva.
  - O card na tela de serviços renderiza a foto com sucesso graças às dimensões explícitas no componente `<Image>`.

**PASSED** (Resolvido na Etapa 5 via conversão para `ArrayBuffer` e dimensões explícitas no `CardService`).

---

### `ST-05` - Criação de Nova Categoria Inline no Dropdown
- **Pré-condição:** Estar na modal de Novo Serviço.
- **Passos:**
  1. No campo "Categoria", toque no ícone à direita (ícone de categoria/adicionar).
  2. O submodal *"Criar Nova Categoria"* se abre.
  3. Digite o nome: `"Estética Facial"`.
  4. Toque em *"Criar categoria"*.
- **Resultado Esperado:**
  - O submodal fecha.
  - A nova categoria é automaticamente selecionada no dropdown do formulário sem recarregar a tela.

**PASSED**

---

### `ST-06` - Bloqueio de Categoria Duplicada (Case-Insensitive)
- **Pré-condição:** Categoria "Barbearia" já existente.
- **Passos:**
  1. Abra o submodal de criar categoria.
  2. Digite `"barbearia"` (letras minúsculas) ou `" Barbearia "`.
  3. Toque em *"Criar categoria"*.
- **Resultado Esperado:**
  - Feedback de erro inline em texto vermelho exibido diretamente no formulário: `"Você já possui uma categoria com este nome"`.
  - Nenhuma requisição duplicada é enviada ao Supabase.
  - O submodal permanece aberto para correção.

**PASSED** (Resolvido na Etapa 5 com feedback de erro inline em texto vermelho).

---

### `ST-07` - Bloqueio de Preço Zerado (`R$ 0,00`) e Negativos
- **Pré-condição:** Modal de Novo Serviço aberta.
- **Passos:**
  1. Preencha todos os campos obrigatórios.
  2. No campo "Valor", digite `R$ 0,00` ou deixe `0`.
  3. Toque em *"Salvar Serviço"*.
- **Resultado Esperado:**
  - O envio é bloqueado.
  - Mensagem de erro visível no formulário: *"O valor do serviço deve ser maior que R$ 0,00"*.

**PASSED**

---

### `ST-08` - Bloqueio de Duração Zerada (`0h 0m`)
- **Pré-condição:** Modal de Novo Serviço aberta.
- **Passos:**
  1. Preencha os campos obrigatórios e defina:
     - **Horas:** `0`
     - **Minutos:** `0`
  2. Toque em *"Salvar Serviço"*.
- **Resultado Esperado:**
  - O envio é bloqueado.
  - Mensagem de erro no campo de minutos: *"A duração deve ser de pelo menos 1 minuto"*.

**PASSED**

---

### `ST-09` - Bloqueio de Duração Superior a 12 Horas (> 720m)
- **Pré-condição:** Modal de Novo Serviço aberta.
- **Passos:**
  1. Defina:
     - **Horas:** `13`
     - **Minutos:** `0`
  2. Toque em *"Salvar Serviço"*.
- **Resultado Esperado:**
  - O envio é bloqueado.
  - Mensagem de erro: *"A duração não pode ultrapassar 12 horas (720 min)"*.

**PASSED**

---

### `ST-10` - Abertura ao Tocar no Card e Pré-Carregamento
- **Pré-condição:** Ter ao menos um serviço cadastrado na listagem.
- **Passos:**
  1. Toque diretamente no corpo de um card de serviço (área do texto ou imagem, fora do botão "Copiar Link").
- **Resultado Esperado:**
  - A modal se abre suavemente de baixo para cima.
  - O cabeçalho exibe: *"Editar Serviço"*.
  - O botão de ação exibe: *"Salvar Alterações"*.
  - Todos os dados (nome, descrição, categoria, horas, minutos, valor mascarado, cor e imagem) aparecem exatamente como cadastrados.
  - No rodapé da modal, o botão vermelho *"Excluir Serviço"* é exibido.

**PASSED**

---

### `ST-11` - Atualização de Dados Cadastrais (Nome, Preço, Duração)
- **Pré-condição:** Modal de edição aberta para um serviço.
- **Passos:**
  1. Modifique o Nome para `"Corte Degradê Premium"`.
  2. Modifique o Valor para `R$ 70,00`.
  3. Modifique os Minutos para `50`.
  4. Toque em *"Salvar Alterações"*.
- **Resultado Esperado:**
  - Toast de sucesso: *"Serviço atualizado com sucesso!"*.
  - A modal fecha.
  - O card na tela reflete os novos dados instantaneamente (`R$ 70,00` e `50 min(s)`).

**PASSED**

---

### `ST-12` - Troca de Foto de Capa vs Manutenção de Foto Existente
- **Pré-condição:** Serviço com foto já cadastrada aberto em edição.
- **Passos:**
  1. **Teste A (Manter Foto):** Altere apenas a descrição e toque em *"Salvar Alterações"*. Verifique que a imagem continua intacta e nenhum upload duplicado ocorreu.
  2. **Teste B (Trocar Foto):** Abra novamente a edição, selecione outra imagem da galeria e toque em *"Salvar Alterações"*.
- **Resultado Esperado:**
  - A nova imagem é enviada com sucesso via `ArrayBuffer` para o Storage e a nova URL pública é associada.
  - O card atualiza para a nova foto.

**PASSED** (Resolvido na Etapa 5 com correção de upload via `ArrayBuffer`).

---

### `ST-13` - Remoção da Foto de Capa na Edição
- **Pré-condição:** Serviço com foto aberta em edição.
- **Passos:**
  1. Toque no ícone da lixeira vermelha ao lado da imagem de capa.
  2. A imagem desaparece e o ícone de câmera/busca volta a ser exibido.
  3. Toque em *"Salvar Alterações"*.
- **Resultado Esperado:**
  - O serviço é atualizado no Supabase com `cover_image_url: null`.
  - O card na lista passa a exibir o placeholder cinza padrão.

**PASSED** (Resolvido na Etapa 5 com tratamento adequado de remoção de imagem).

---

### `ST-14` - Exclusão de Serviço (Soft-Delete) com Confirmação
- **Pré-condição:** Ter um serviço cadastrado.
- **Passos:**
  1. Toque no card do serviço para abrir a modal de edição.
  2. Role até o rodapé e toque em *"Excluir Serviço"*.
  3. Observe o popup nativo de confirmação.
  4. Toque em *"Cancelar"* -> O alerta fecha e o serviço permanece intacto.
  5. Toque novamente em *"Excluir Serviço"* e selecione *"Excluir"*.
- **Resultado Esperado:**
  - O serviço é inativado no Supabase (`active: false`).
  - Toast: *"Serviço excluído com sucesso!"*.
  - A modal fecha e o card é removido instantaneamente da tela.

**PASSED**

---

### `ST-15` - Renomeação de Categoria Existente
- **Pré-condição:** Ter uma categoria criada pelo usuário (ex: "Barbearia").
- **Passos:**
  1. No header do accordion "Barbearia", localize e toque no botão de opções `⋮`.
  2. Um Menu Popup customizado se abre ao lado do botão.
  3. Selecione a opção *"Renomear Categoria"*.
  4. Na modal nativa e responsiva, altere o nome para `"Barbearia & Lounge"`.
  5. Confirme.
- **Resultado Esperado:**
  - O nome do accordion na tela se atualiza imediatamente para *"Barbearia & Lounge"*.
  - Os serviços contidos dentro da pasta continuam nela.

**PASSED** (Aprimorado na Etapa 5 com Menu Popup customizado e modal responsiva).

---

### `ST-16` - Exclusão de Categoria com Reatribuição para "Outros"
- **Pré-condição:** Ter uma categoria (ex: "Massoterapia") com 2 serviços cadastrados.
- **Passos:**
  1. Toque no botão de opções `⋮` no header de "Massoterapia".
  2. Selecione *"Excluir Categoria"* via Menu Popup.
  3. Confirme a exclusão no alerta.
- **Resultado Esperado:**
  - A categoria "Massoterapia" é apagada do banco.
  - Os 2 serviços têm seu `category_id` alterado para `null` e aparecem automaticamente agrupados na pasta *"Outros"*.

**PASSED**

---

### `ST-17` - Imutabilidade e Proteção da Categoria Padrão "Outros"
- **Pré-condição:** Ter serviços agrupados na categoria "Outros".
- **Passos:**
  1. Localize o header da categoria "Outros".
  2. Verifique a ausência do botão de opções `⋮`.
- **Resultado Esperado:**
  - A categoria "Outros" **NÃO exibe** o botão de opções `⋮`, garantindo proteção contra renomeação ou exclusão.

**PASSED** 

---

### `ST-18` - Filtragem em Tempo Real e Estado Vazio (`ResearchBar`)
- **Pré-condição:** Ter múltiplos serviços em categorias variadas.
- **Passos:**
  1. Toque no campo *"Pesquisar serviço"*.
  2. Digite parte do nome de um serviço (ex: `"Degradê"`).
- **Resultado Esperado:**
  - Apenas as categorias que contêm serviços correspondentes continuam visíveis.
  - Ao limpar a busca, todas as pastas e serviços voltam a ser exibidos instantaneamente.

**PASSED** 

---

### `ST-19` - Ação "Copiar Link" do Card com Slug Dinâmico
- **Pré-condição:** Empresa com slug cadastrado (ex: `barbearia-vintage`).
- **Passos:**
  1. No card de qualquer serviço, toque no botão pílula *"Copiar Link"*.
  2. Verifique que o toque NÃO abre a modal de edição.
- **Resultado Esperado:**
  - Toast: *"Link do serviço copiado!"*.
  - O link colado segue a estrutura exata: `https://connectservice.com.br/barbearia-vintage?service={id_do_servico}`.

**PASSED** 

---

### `ST-20` - Compartilhar Página Geral de Agendamento
- **Pré-condição:** Empresa com slug cadastrado.
- **Passos:**
  1. No topo da tela, toque no botão *"Compartilhar página agendamento"*.
- **Resultado Esperado:**
  - Toast: *"Link da página de agendamento copiado!"*.
  - O link colado é a URL raiz da empresa: `https://connectservice.com.br/barbearia-vintage`.

**PASSED** 

---

### `ST-21` - Resiliência e Proteção contra Cliques Múltiplos (`isSubmitting`)
- **Pré-condição:** Modal de cadastro ou edição preenchida.
- **Passos:**
  1. Toque rapidamente de forma repetida no botão *"Salvar Serviço"* ou *"Salvar Alterações"*.
- **Resultado Esperado:**
  - O botão entra em estado `isSubmitting` com opacidade reduzida, texto *"Salvando..."* e indicador `ActivityIndicator` visível.
  - Cliques subsequentes são ignorados.

**PASSED**

---

## 🏁 Checklist Resumo para QA / Homologação

```markdown
- [x] ST-01: Listagem inicial e contagem em accordions
- [x] ST-02: Pull-to-refresh
- [x] ST-03: Criação sem imagem (opcional)
- [x] ST-04: Criação com imagem (upload Supabase Storage)
- [x] ST-05: Criação de categoria inline
- [x] ST-06: Bloqueio de categoria duplicada
- [x] ST-07: Bloqueio de preço R$ 0,00
- [x] ST-08: Bloqueio de duração 0h 0m
- [x] ST-09: Bloqueio de duração > 12h
- [x] ST-10: Toque no card abre edição pré-populada
- [x] ST-11: Atualização de dados cadastrais
- [x] ST-12: Troca de imagem vs Manutenção de imagem
- [x] ST-13: Remoção de imagem na edição
- [x] ST-14: Exclusão de serviço (Soft-Delete) com alerta
- [x] ST-15: Renomeação de categoria
- [x] ST-16: Exclusão de categoria com reatribuição para "Outros"
- [x] ST-17: Imutabilidade da categoria "Outros"
- [x] ST-18: Busca em tempo real e estado vazio
- [x] ST-19: Copiar link do card independente
- [x] ST-20: Compartilhar página de agendamento
- [x] ST-21: Bloqueio de toques múltiplos (isSubmitting)
```
