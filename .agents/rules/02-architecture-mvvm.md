---
trigger:
  path_match: "{src,web/src}/**/*"
---

# Diretrizes de Arquitetura MVVM e Componentização (connect_service_mobile)

## 1. Padrão MVVM (Model-View-ViewModel)
O projeto `connect_service_mobile` segue rigorosamente a arquitetura modular no padrão MVVM:
- **View (`*.view.tsx` ou `index.tsx` da feature):** Cuida **apenas** da renderização e estrutura visual com NativeWind/Tailwind. Não deve conter lógica de negócio, chamadas diretas de API/Supabase ou gerenciamento de estado complexo. Ela consome propriedades e callbacks do ViewModel.
- **ViewModel (`use*ViewModel.ts`):** Custom hooks que gerenciam os estados, validação de formulários (react-hook-form + zod/yup), chamadas de serviços e lógica de negócio específica daquela tela/modal.
- **Model (Services, Schemas e Types):** Estruturas de dados, contratos em `.scheme.ts`, cliente Supabase (`~/lib/supabase`), stores Zustand (`~/store/`) e TurboModules Nativos (`~/specs/`).

**Vale para todo front-end do projeto**, não só para o app: o site em `web/` e qualquer outro que vier. Mudam as ferramentas (no site, React, CSS e Vitest no lugar de React Native, NativeWind e Jest), não a separação:
- a View não chama service, não acessa armazenamento nem endereço do navegador e não decide regra;
- toda tela com estado ou regra tem o seu ViewModel, testado sem renderizar a View;
- só `src/services/` do projeto fala com o Supabase, e quem chama o service é o ViewModel.

## 2. Estrutura de Diretórios de Features
```
src/
  app/                     # Rotas do Expo Router
  components/              # Componentes de UI reutilizáveis e modais
    modals/
  hooks/                   # Hooks globais e utilitários
  lib/                     # Configurações de clientes (Supabase, etc)
  models/                  # Interfaces de dados e tipos de negócio
  screens/                 # Funcionalidades / Telas do aplicativo
    <featureView>/
      <feature>.view.tsx
      use<Feature>ViewModel.ts
      <feature>.scheme.ts
      use<Feature>ViewModel.test.ts
  specs/                   # Especificações TypeScript de TurboModules Nativos
  store/                   # Gerenciamento de estado global Zustand + MMKV
```

## 3. Componentização e Performance de Renderização
- **Componentização:** Mantenha componentes pequenos, focados e com responsabilidade única. Evite arquivos monolíticos gigantes.
- **Listas:** Use `FlatList` ou `SectionList` em vez de `ScrollView` para renderizar listas longas ou dinâmicas para permitir a reciclagem de células.
- **Memorização:** Use `React.memo`, `useMemo` e `useCallback` **somente** quando houver ganho real comprovado de performance. Evite otimização prematura.

## 4. Desenvolvimento Android e iOS (Nativo & TurboModules)
- Auxilie na depuração do build nativo (Gradle/Kotlin em Android, CocoaPods/Swift/Obj-C++ em iOS) quando relacionado a TurboModules, Codegen, JSI, permissões do sistema (`AndroidManifest.xml`, `Info.plist`) e linkagem de pacotes.

## 5. Documentação Contínua de Páginas (.sdd/pages/)
- **Mapeamento Exclusivo de Páginas/Telas (Screens/Routes):** Toda vez que uma **Página/Tela inteira do aplicativo** (localizada em `src/app/` ou `src/screens/`) for criada, refatorada ou receber novas regras de negócio/componentes, a IA é **OBRIGADA** a atualizar o arquivo correspondente em `.sdd/pages/<pagina>.md` mantendo a rota, o contexto, as regras de negócio e os componentes utilizados 100% sincronizados.
- **Componentes e Modais Reutilizáveis:** Componentes visuais e modais (como `CustomTextInput`, `Modalize`, etc.) NÃO geram arquivos soltos em `.sdd/pages/`. Eles são catalogados no `.sdd/COMPONENTS_CATALOG.md` e referenciados dentro da documentação da página que os consome.
