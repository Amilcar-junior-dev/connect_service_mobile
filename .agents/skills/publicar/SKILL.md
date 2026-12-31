---
name: publicar
description: Leva uma branch testada até a Developer (commit, push, PR, verify do GitHub e merge) e, com uma segunda ordem, da Developer até a main. Use quando o desenvolvedor disser "pode publicar", "pode ir para a main" ou /publicar. Nunca use por conta própria.
---

# Skill: publicar

São duas ordens separadas, sempre do desenvolvedor. Uma nunca vale pela outra, nem para a próxima feature.

| Ordem | Autoriza |
|---|---|
| "Pode publicar" | commit, push, PR para `Developer` e merge na `Developer` |
| "Pode ir para a main" | PR da `Developer` para a `main` e merge na `main` |

## Para a Developer
1. Confira a branch, `git status` e o que vai entrar. Não inclua `.env`, chaves nem mudanças de outra tarefa.
2. Rode `yarn verify --feature <nome>`. Reprovado: corrija ou pare e explique.
3. Faça os commits e o push da branch.
4. Abra o PR com `gh pr create --base Developer`. O padrão do GitHub é `main`: informe sempre o destino.
5. Confira conflitos com `gh pr view <n> --json mergeable,mergeStateStatus`. Resolva na branch da feature, nunca com force push. Se o conflito envolver uma decisão de produto, pergunte.
6. Espere o `verify` do GitHub com `gh pr checks <n> --watch`. Falhou: corrija, faça push e espere de novo.
7. Com o `verify` verde e sem conflito, faça `gh pr merge <n> --merge --match-head-commit <sha verificado>`. Não apague a branch.

## Para a main
1. Se houver migration nova, confirme com o desenvolvedor que ela já foi aplicada no Supabase.
2. Abra o PR com `--base main --head Developer` e repita os passos 5 a 7.
3. Confira o `verify` que roda na `main` depois do merge.

## Nunca
- Fazer merge com o `verify` reprovado, pendente ou ausente.
- Usar `--admin`, `--no-verify` ou force push.
- Fazer push direto na `Developer` ou na `main`.

Ao terminar, informe o link do PR e o resultado real de cada etapa.
