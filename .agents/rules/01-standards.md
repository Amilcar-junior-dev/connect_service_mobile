---
trigger:
  file_extension: [ts, tsx, js, jsx]
---

# Padrões do Projeto e Diretrizes de Codificação (SDD)

## 1. Stack e Versões
- Respeite as especificações técnicas, bibliotecas e versões descritas em `.sdd/spec.md` (React Native 0.81.5, Expo SDK 54 com New Architecture, NativeWind, Supabase, Zustand + MMKV).

## 2. Tipagem e Sintaxe TypeScript
- **Tipagem Forte:** Sempre use TypeScript puro e estrito. Evite o uso de `any`.
- **Retornos de Funções:** Prefira tipos de retorno explícitos em todas as funções exportadas.
- **Sintaxe de `className` (NativeWind):** Em componentes ou estilos React Native (usando NativeWind), nos atributos `className`, você deve **sempre** usar a sintaxe de template strings (chaves envolvendo crases, ex: `className={`flex-1 bg-surface`}`) em vez de strings normais (`""` ou `''`).
- **Operador de Encadeamento Opcional (`?.`):**
  - Use quando o valor puder ser `null` ou `undefined`: respostas de API, itens de array, props opcionais e callbacks opcionais.
  - Não use em valores garantidos pelo tipo. Nesses casos ele esconde o erro em vez de evitá-lo.
  - *Exemplos:* `user?.name`, `items?.[0]`, `onSelect?.(item)`.

## 3. Design de Funções
- Quando uma função possuir mais de 2 parâmetros, prefira passar um **objeto** com propriedades nomeadas.
  - *Incorreto:* `createUser(name, age, role)`
  - *Correto:* `createUser({ name, age, role })`

## 4. Verificação
- Ao concluir uma alteração, rode `yarn verify` e informe o resultado real.
- Arquivos novos ou alterados não podem ganhar erros de lint. Não corrija o legado de outros arquivos sem pedido.
