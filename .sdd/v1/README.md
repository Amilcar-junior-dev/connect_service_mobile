# Documentação da V1

- `v1.json`: fonte. Módulos, tópicos, perguntas e decisões.
- `index.html`: página gerada para leitura. Não edite à mão.
- Depois de mudar o `v1.json` ou o `template.html`, rode `node .sdd/v1/build.mjs`.

- `etapas` no `v1.json` alimenta a página Andamento: `f` marca tarefa feita, `q` diz quem faz (sem `q`, a IA). Etapa: `feito`, `agora`, `depois` ou `pos` (depois do lançamento).
- `*-rascunho.md`: recursos adiados, com o desenho guardado.

Situação dos itens (`s`): `ok` definido, `prop` proposta da IA ainda não confirmada, `aberto` espera resposta, `fora` não entra na V1.
Só `ok` pode virar código. `ap` marca a data em que uma proposta da IA foi aprovada pelo desenvolvedor. Quando o desenvolvedor responder, registre em `decisoes` (`{"p":"P01","r":"resposta","d":"AAAA-MM-DD"}`) e atualize os itens ligados à pergunta.
