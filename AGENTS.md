# Connect Service Mobile: regras para agentes de IA

Fonte única de regras do projeto, para qualquer IA (Claude Code, Codex, Cursor e outras).
App de gestão para barbearias, salões e autônomos: Expo 54, React Native 0.81, TypeScript, NativeWind v4, Zustand + MMKV e Supabase.

## Ao iniciar

1. Leia `.sdd/STATE.md`: branch, situação de cada módulo e próximo passo. Exceção: revisores leem só o que o pacote de revisão indica.
2. Se a tarefa for de uma feature, leia `.sdd/features/<feature>/`.
3. Confira no código o que os documentos afirmam. Se divergirem, avise; não presuma que o documento está certo.

## Regras essenciais

- Responda sempre em português do Brasil.
- Com a flag `-NM` no pedido, apenas explique. Não modifique nada.
- Antes de uma mudança complexa, apresente o plano e espere a aprovação do desenvolvedor.
- Não faça commit, push nem merge sem pedido do desenvolvedor. "Pode publicar" autoriza até o merge na `Developer`; a `main` exige outra ordem (skill `publicar`). O commit aciona um hook local que envia dados ao Notion e ao Gemini.
- Nunca exponha chaves ou o conteúdo do `.env`.
- Preserve mudanças pendentes que não são da sua tarefa.

## Trilhas

Antes de alterar código, escolha a trilha e diga o motivo em uma frase (detalhes em `.agents/rules/04-trilhas.md`):

- **Rápida:** ajuste visual ou bug simples. Corrigir e rodar o `verify`; revisão curta se mudar lógica.
- **Média:** comportamento em módulo existente. Plano, ok do desenvolvedor, testes e um revisor independente.
- **Completa:** tela, módulo ou fluxo novo. Skill `build-feature`.

Login, permissões, banco, exclusão de dados, valores e agenda nunca vão pela rápida.

## Código

- MVVM em **todo front-end** do projeto (app em `src/`, site em `web/` e os próximos): a View só renderiza; estado e regras ficam no ViewModel; Supabase só na pasta `src/services/` de cada projeto.
- TypeScript estrito, sem `any`.
- `className` sempre com template string: ``className={`flex-1`}``.
- Use `?.` quando o valor puder ser nulo ou indefinido. Não use em valores garantidos pelo tipo: isso esconde erros.
- Funções com mais de 2 parâmetros recebem um objeto.
- Sem `console.log`. Erro que afeta o usuário precisa aparecer para ele.
- Antes de criar um componente, consulte `.sdd/COMPONENTS_CATALOG.md`.
- Dependências com Yarn, não npm: `yarn install` no app e `yarn --cwd web install` no site.
- Toda mudança de banco entra como migration em `supabase/migrations/`.

## Antes de dizer que terminou

Rode e informe o resultado real, inclusive falhas:

```bash
yarn verify
yarn verify --feature <nome>   # ao concluir uma feature: exige prova de todos os critérios
```

- O `verify` roda TypeScript, ESLint, testes, links, migrations e provas, do app e do site em `web/`. O pre-push e o GitHub Actions rodam o mesmo comando.
- Nunca contorne a trava: não use `--no-verify`, não aumente `scripts/verify-baseline.json` nem enfraqueça o `verify` para passar.
- `scripts/verify-baseline.json` lista problemas antigos tolerados. Só pode diminuir, com `yarn verify --update-baseline`.
- As provas ficam em `.sdd/features/<feature>/provas.json` (formato em `.agents/rules/00-behavior.md`). Prova manual só entra depois que o desenvolvedor confirmar que testou.

- Cada critério de aceite precisa de prova: um teste ou uma verificação manual registrada. **Critério sem prova está reprovado.**
- Nunca cite teste, arquivo, cobertura ou validação que não exista ou que você não executou.
- Quem escreveu o código não o aprova. Gere o pacote com `yarn review:pack` e entregue-o a um subagente, a uma sessão nova ou a outra IA.

## Onde está cada coisa

| Preciso de | Arquivo |
|---|---|
| Estado atual e pendências | `.sdd/STATE.md` |
| Processo e estrutura das specs | `.agents/rules/00-behavior.md` |
| Padrões de código | `.agents/rules/01-standards.md` |
| Arquitetura MVVM | `.agents/rules/02-architecture-mvvm.md` |
| Regressão | `.agents/rules/03-regression-audit.md` |
| Escolher a trilha | `.agents/rules/04-trilhas.md` |
| Iniciar uma tarefa | `.agents/skills/kickoff/SKILL.md` |
| Construir uma feature | `.agents/skills/build-feature/SKILL.md` |
| Revisar código | `.agents/skills/review-code/SKILL.md` |
| Publicar na `Developer` e na `main` | `.agents/skills/publicar/SKILL.md` |
| Encerrar uma sessão | `.agents/skills/handoff/SKILL.md` |
| Registrar uma decisão | `.agents/skills/create-adr/SKILL.md` |
| Papéis dos agentes | `.agents/subagents/` |
| Visão do produto e telas | `.sdd/spec.md`, `.sdd/pages/` |
| Banco e regras de acesso | `.sdd/database/` |
| Decisões técnicas | `.sdd/decisions/` |

Quando o desenvolvedor escrever `/build-feature`, `/review-code`, `/handoff`, `/publicar` ou `/create-adr`, siga a skill correspondente em `.agents/skills/`, mesmo que sua ferramenta não a carregue sozinha.

`.sdd/history/` é só consulta: não siga regras de lá. Se duas regras se contradisserem, vale este arquivo; avise o desenvolvedor.
