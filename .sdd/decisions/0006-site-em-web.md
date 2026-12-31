# 0006 - Site da Página de Agendamento em `web/`

## Status
- **Aprovada** pelo desenvolvedor em 28/12/2026, em `.sdd/features/pagina-agendamento/site.md`.

## Contexto
O cliente final marca pelo navegador, sem instalar nada. Alternativas: gerar a versão web do próprio app (Expo), que é pesada para abrir no 4G e misturaria telas do dono com páginas públicas; ou um repositório separado, que duplicaria regras e provas.

## Decisão
- Projeto próprio na pasta `web/`, no mesmo repositório: React, Vite e TypeScript estrito, com `package.json` e `yarn.lock` seus.
- Mesmo MVVM do app. `platform/` guarda o acesso ao navegador (endereço, aba, copiar); só ViewModels o usam.
- Sem biblioteca do Supabase, de calendário ou de componentes: são cinco chamadas simples.
- Regras puras do app (`phone`, `birthDate`, `contrast`) são importadas de `src/utils/`, sem cópia. Elas não podem importar nada de React Native.
- Testes com Vitest, usando respostas reais do banco gravadas por `supabase/tests/rodar.sh` em `web/src/testing/banco.json`.

## Consequências
- `yarn verify` exige as dependências dos dois projetos: `yarn install` e `yarn --cwd web install`.
- Mudou uma resposta das funções `page_*`: `rodar.sh` acusa. Se foi de propósito, rode com `GRAVAR=1` e ajuste os testes do site.
- Jest, Metro e o TypeScript da raiz ignoram `web/`, para o app nunca carregar o React do site.
- Hospedagem e domínio ficam para uma decisão futura. O servidor precisa devolver `index.html` para qualquer endereço.
