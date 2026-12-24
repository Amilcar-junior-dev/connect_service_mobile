# Checklist de Implementação: Connect Service Mobile

Este checklist acompanha o progresso de desenvolvimento do aplicativo com base nas especificações do Spec-Driven Development (SDD).

## 1. Infraestrutura e Configuração Base
- [x] Configuração inicial do projeto React Native Expo (SDK 54) com TypeScript
- [x] Roteamento estruturado com Expo Router (`src/app`)
- [x] Configuração do NativeWind v4 (Tailwind CSS) e variáveis de tema em `src/styles`
- [x] Definição de alias de caminhos (`~/`) no `tsconfig.json`

## 2. Fluxo de Autenticação e Login
- [x] Criação do Schema de Validação de Login (`login.scheme.ts`)
- [x] Implementação do ViewModel de Login (`useLoginViewModel.ts`)
- [x] Implementação da View de Login (`login.view.tsx`) com NativeWind
- [x] Redirecionamento condicional de sessão em `src/app/index.tsx`
- [x] Sistema Global de Toast Feedback (`ToastContainer.view.tsx` e `useToastStore.ts`)
- [x] Mapeador de erros da Auth do Supabase em pt-BR (`errorMapper.ts`)

## 3. Tela Home e Dashboard (`src/screens/home`)
- [x] Criação do componente base `HomeView`
- [x] Implementação do `TopSheet` animado (Reanimated) para perfil de usuário
- [x] Integração do calendário expansível (`ExpandableCalendarScreen`)
- [x] Implementação do Menu Flutuante (`FloatingMenu`)

## 4. Agendamentos (`src/screens/appointments`)
- [x] Criação do componente de View (`appointments.view.tsx`)
- [x] Criação do ViewModel associado para gerenciamento de agendamentos
- [x] Integração com serviço de calendário e persistência

## 5. Serviços (`src/screens/services`)
- [x] Criação do Schema de Validação de Serviços (`serviceScreen.scheme.ts`)
- [x] Implementação do ViewModel de Serviços (`serviceScreen.viewModel.ts`)
- [x] Implementação da View de Serviços (`service.view.tsx`)
- [x] Fluxo completo de cadastro, edição e exclusão de serviços

## 6. Mais / Configurações (`more`)
- [x] Criação da View de Perfil e Configurações (`more.view.tsx`)
- [ ] Implementação de edição de dados cadastrais
- [x] Função de logout da aplicação

## 7. Modal Novo Serviço (`src/components/modals/modalsServices/newService/ModalNewService.view.tsx`) 
- [x] Adicionar novo select input de Categorias
  - [x] Utilizar o componente `src/components/inputs/selectInput/CustomSelectDropdown.view.tsx` como `radioButton` para demonstrar as opções de categorias
  - [x] Ao clicar e selecionar a opção ela deve ficar selecionada no dropdown
  - [x] O dropdown não deve ter o ícone `leftIcon`
- [x] Certificar de que o novo campo componha o objeto final de dados de um serviço
- [x] Habilitar o botão `rightActionIcon` para adicionar uma nova categoria caso não exista nas opções iniciais;
  - [x] O botão deve utilizar o ícone `src/assets/svg/Category.svg` 
    - [x] O background do botão e o ícone deve ter a cor padrão disponível no `CustomSelectDropdown`
  - [x] Clicando no `rightActionIcon` deve abrir uma modal do tipo Alert ( componente do react native)
    - [x] A modal Alert deve conter um input de texto utilizando o componente `src/components/inputs/textInput/CustomTextInput.view.tsx`
    - [x] Abaixo deve haver um botão com o nome `Criar categoria` que utiliza o componente `TouchableOpacity` do react-native
    - [x] Clicar em `Criar categoria` deve adicionar uma nova opção ao dropdown de seleção de categoria

## 8. Página de Serviços (`src/screens/services/service.view.tsx`)
  ### A. Cabeçalho
    - [x] Criar Cabeçalho da página com o nome `Meus Serviços`;
  ### B. Componente de pesquisa
    - [x] Criar componente de pesquisa;
      - [x] Componente de pesquisa deve ser adicionado a pasta `src/components/researchBar`;
      - [x] Background do componente deve ser na cor `divider`;
      - [x] Deve utilizar o ícone `src/assets/svg/Search.svg` na cor `muted` e posicionado no canto direito;
      - [x] Componente deve permitir receber uma propriedade `placeholder` opcional;
      - [x] Placeholder padrão do componente deve ser `Pesquisar`;
      - [x] O componente deve permitir receber uma lista de opções e devolvê-la de forma filtrada
  ### C. Botão de Novo Serviço
    - [x] Criar botão de novo Serviço com o ícone `src/assets/svg/Plus.svg` na cor `muted`;
    - [x] Ao clicar no botão a modal de novo serviço deve aparecer `src/components/modals/modalsServices/newService/ModalNewService.view.tsx`
  ### D. Criar botão de compartilhamento de página de agendamento
    - [x] Criar botão utilizando o ícone `src/assets/svg/PageAgendLink.svg` na cor `muted`
    - [x] Clicando no botão o link deve ser copiado para a área de transferência
  ### E. Criação de container de serviços
    - [x] Container deve receber os cards de serviços que tiverem a prop `category` como o nome da categoria. EX: Container de serviços Estética deve conter os cards de serviços que estiverem com a prop `category` marcada como `Estética`;
    - [x] O Container deverá possuir o nome da categoria e a quantidade ( length ) de serviços cadastrados nela.
    - [x] Container deve abrir e fechar com uma animação suave de crescimento assim como acontece no componente `src/components/inputs/selectInput/CustomSelectDropdown.view.tsx`;
      - [x] Quando estiver fechado deve usar o ícone `src/assets/svg/FolderClose.svg` na cor `ink`;
      - [x] Quando estiver aberto deve usar o ícone `src/assets/svg/FolderOpen.svg` na cor `ink`;
      - [x] A seta utilizada deverá ser a `src/assets/svg/ArrowDown.svg` e seguir o mesmo padrão de abertura e fechamento do componente `src/components/inputs/selectInput/CustomSelectDropdown.view.tsx` mudando a posição quando estiver aberta e fechada

## 9. Página More (`src/app/(private)/(tabs)/more.tsx`)
  ### A. Criação da Screen More 
    - [x] Criar a pasta e arquivo dentro de Screen e referenciá-la em `src/app/(private)/(tabs)/more.tsx`;
  ### B. Criação de dropdown para o menu da página
    - [x] O dropdown deve permitir componentes filhos que serão responsáveis pelas opções da página more e deve seguir as seguintes regras:
      - [x] Abrir com uma animação de altura assim como ocorre no componente `src/components/inputs/selectInput/CustomSelectDropdown.view.tsx`
      - [x] Quando aberto o container deve ficar selecionado com a cor `stone`;
      - [x] Apenas 1 dropdown deve ficar aberto na página (estando um aberto, ao clicar no próximo o atual deve fechar)
    - [x] As opções da página com o dropdown inicialmente são as seguintes:
      - [x] Título: `Página de agendamentos`; Ícone: `src/assets/svg/LogoConnect.svg`
      - [x] Título: `Horário de Atendimento`; Ícone: `src/assets/svg/Clock.svg`;
      - [x] Título: `Funcionários`; Ícone: `src/assets/svg/Peoples.svg`;
      - [x] Título: `Integrações`; Ícone: `src/assets/svg/Integrations.svg`;
      - [x] Título: `Compartilhar App`; Ícone: `src/assets/svg/Heart.svg`;
      - [x] Título: `Sair`; Ícone: `src/assets/svg/Exit.svg`
  ### C. Criação dos componentes do dropdown de Página de agendamentos
    - [x] Criação do componente de input de imagem de capa;
      - [x] Deve utilizar o ícone `src/assets/svg/WithoutImage.svg`
      - [x] Deve utilizar Hook existente de captura de imagem `src/hooks/useImagePicker.ts`
    - [x] Utilização do componente de imagem para adicionar o logotipo da empresa, utilizar o componente de captura de imagem já utilizado na modal de criação de novo cliente (modalNewClient)
    - [x] Criação de campos de input utilizando o componente padrão `src/components/inputs/textInput/CustomTextInput.view.tsx`;
    - [x] Criação de componente reutilizável de seleção de cores;
      - [x] Atualmente o componente se encontra de forma estática em `src/components/modals/modalsServices/newService/ModalNewService.view.tsx` (L120), 
  ### D. Criação dos componentes do dropdown de Horários de atendimento
    - [x] Criar componente toggle reutilizável para habilitar e desabilitar os horários de atendimento da semana;
      - [x] O componente deve realizar uma animação de transição horizontal mudando o trajeto da 'bolinha interna' e da cor de fundo
      - [x] Quando desabilitado o container do toggle deve ficar com a cor `stone` e o círculo interno na cor `tabbar`
      - [x] Quando habilitado o container do toggle deve ficar com a cor `success` e o círculo com a cor `stone`;
    - [x] As opções dos dias devem contemplar de segunda a domingo
    - [x] Os inputs de horários devem demonstrar a visualização do horário e a tag AM / PM para especificar o período do dia;
    - [x] Quando o input de horário estiver selecionado ele deve ficar com a borda na cor `accent`
    - [x] Ao clicar no input uma modal central deve aparecer para a seleção do horário
      - [x] IMPORTANTE: os horários de minuto devem seguir o intervalo de 15 em 15 minutos por padrão, podendo ser configurável de acordo com a necessidade
      - [x] Para construir a modal utilizar o componente de seleção de horários já utilizado no componente `src/components/inputs/timeSelect/TimeSelectDropdown.view.tsx`. Caso necessário crie um componente próprio com o seletor de horários para aproveitá-lo tanto no `TimeSelectDropdown` quanto em outros locais como na nossa tela more;
    - [x] Criação de botão `Copiar para outros dias` com `TouchableOpacity` sendo que ao clicar nele todos os outros inputs de horários devem receber o mesmo horário do input que foi selecionado (Hora de início e término) e utilizar o ícone `src/assets/svg/Copy.svg`
  ### E. Criação dos componentes do dropdown de Funcionários
    - [x] Deve utilizar o componente de pesquisa `src/components/researchBar/ResearchBar.view.tsx`
    - [x] Deve criar botão com o ícone `src/assets/svg/Plus.svg` e o nome `Adicionar Funcionário`, ao clicar no botão deve-se abrir uma modal de criação de Funcionário
    - [x] Modal de criação de funcionário deve ter o CircularPicker para adicionar a foto (utilizar o componente `src/components/inputs/circularImageInput/CircularImageInput.view.tsx`)
    - [x] Dropdown deve listar card de funcionários (utilizar o mesmo componente da listagem de pacientes)

## 10. Criação do Fluxo de Autenticação
  ### A. Criação da tela de Login
    - [x] Criar a tela de login em `src/screens/loginView/login.view.tsx`.
    - [x] Adicionar a logo `src/assets/svg/LogoConnect.svg` centralizada conforme imagem.
    - [x] Criar formulário com os campos de email e senha
    - [x] Ao enviar o formulário e salvar o email e senha utilizar o hook `src/store/useAuthStore.ts` para salvar as informações do usuário e token e navegar para a tela home `src/app/(private)/(tabs)/home.tsx`
    - [x] Adicionar botão de "Esqueci minha senha" redirecionando para o fluxo de recuperação de senha
    - [x] Adicionar botão de "Cadastre-se" redirecionando para o fluxo de cadastro
  ### B. Criação da tela de Cadastro
    - [x] Criar a tela de cadastro em `src/screens/registerView/register.view.tsx`.
    - [x] Adicionar a logo `src/assets/svg/LogoConnect.svg` centralizada conforme imagem.
    - [x] Criar formulário com os campos de nome, email e senha
    - [x] Ao enviar o formulário e validar o email e senha utilizar o hook `src/store/useAuthStore.ts` para salvar as informações do usuário e token e navegar para a tela home `src/app/(private)/(tabs)/home.tsx`
    - [x] Adicionar botão de "Já tenho uma conta" redirecionando para a tela de login
  ### C. Criação da modal de Recuperação de Senha
    - [x] Criar a modal de recuperação de senha e referenciá-la em `src/components/modals/GlobalModalManager.tsx`.
    - [x] Criar formulário com o campo de email
    - [x] Ao enviar o formulário e validar o email o usuário deve receber um email com um link de redefinição de senha
    - [x] Adicionar botão de "Já tenho uma conta" redirecionando para a tela de login

## 11. Testes Unitários do Fluxo de Autenticação
  - [x] Instalação do Jest 29 e jest-expo 54 para compatibilidade com React 19/Expo 54
  - [x] Instalação de @testing-library/react-native e test-renderer para React 19
  - [x] Configuração de scripts de testes no `package.json`
  - [x] Criação do arquivo de configuração `jest.config.js` com suporte a aliases `~/`
  - [x] Criação do setup global `jest.setup.js` mockando `react-native-mmkv`, `expo-router` e `supabase`
  - [x] Implementação de testes unitários para a store `useAuthStore.test.ts`
  - [x] Implementação de testes unitários para `useLoginViewModel.test.ts` usando await renderHook
  - [x] Implementação de testes unitários para `useRegisterViewModel.test.ts`
  - [x] Implementação de testes unitários para `modalRecoverPassword.viewModel.test.ts`
  - [x] Execução e validação de sucesso de todos os 35 testes unitários

## 12. Rota e Tela de Redefinição de Senha (reset-password)
  - [x] Criar o Schema de Validação de Redefinição (`resetPassword.schema.ts`) com Zod
  - [x] Implementar o ViewModel de Redefinição (`resetPassword.viewModel.ts`) integrado ao `supabase.auth.updateUser`
  - [x] Implementar a View de Redefinição (`resetPassword.view.tsx`) com NativeWind seguindo o design da tela de cadastro
  - [x] Criar a rota no Expo Router (`src/app/reset-password.tsx`)
  - [x] Criar testes unitários para `resetPassword.viewModel.test.ts`
  - [x] Validar a suíte de testes (`yarn test`) e compilação do TypeScript (`npx tsc --noEmit`)

## 13. TurboModule Nativo de Biometria (NativeBiometrics)
  - [x] Criar a especificação TypeScript `NativeBiometrics.ts` estendendo `TurboModule` em `src/specs/`
  - [x] Implementar o módulo nativo Android em **Kotlin** (`BiometricsModule.kt` e `BiometricsPackage.kt`)
  - [x] Registrar permissões (`USE_BIOMETRIC`) e dependências (`androidx.biometric`) no Android
  - [x] Registrar o `BiometricsPackage` no `MainApplication.kt`
  - [x] Criar a store Zustand persistida com MMKV (`useBiometricsStore.ts`)
  - [x] Criar o custom hook `useBiometrics.ts`
  - [x] Criar a modal de oferta `ModalRegisterBiometrics` e registrar no `GlobalModalManager`
  - [x] Implementar o auto-disparo de biometria e botão manual na tela de login (`useLoginViewModel.ts` e `login.view.tsx`)

## 14. Validação & Refinamento dos Fluxos Existentes
  - [ ] **Validação Completa das Telas e Componentes Implementados:**
    - [ ] Mapeamento e auditoria da tela de Serviços (`src/screens/services`) e integração Supabase
    - [ ] Mapeamento e auditoria das opções e edições da tela `More` (`src/screens/more`)
    - [ ] Edição de dados cadastrais do perfil do estabelecimento na tela `more`
    - [ ] Sincronização do flag de biometria com o `user_metadata` do Supabase
    - [ ] Testes de ponta a ponta (E2E / QA manual) de agendamentos e clientes
  - [ ] **iOS Native Biometrics (Swift):**
    - [ ] Implementar `BiometricsModule.swift` usando o framework `LocalAuthentication` (`LAContext`)
    - [ ] Criar a ponte Objective-C++ `BiometricsModule.mm` para o Codegen/JSI no iOS
    - [ ] Adicionar a permissão `NSFaceIDUsageDescription` no `Info.plist`

## 15. Controle Financeiro e Estatísticas (`financial`) - **Última Feature**
  - [ ] Criar a View financeira (`financial.view.tsx`) com resumo de faturamento
  - [ ] Criar ViewModel de finanças para cálculo de receitas, despesas e comissões
  - [ ] Exibição de gráficos e extrato financeiro
  - [ ] Auditoria de regressão final (`/review-code`) antes do lançamento V1