# Etapa 2, Site: Página de Agendamento

**Situação:** aprovada pelo desenvolvedor em 28/12/2026 e programada em `web/`. Ainda não testada com o Supabase real nem publicada.
**Entrega:** o site em `web/`, funcionando no computador do desenvolvedor. Não muda o app nem o banco, e não publica nada.
**Visual:** `layout.html`, aprovado em 28/12/2026. Este documento descreve o que o layout não mostra.
**Depende de:** `banco.md`. Para testar com dados reais, as duas migrations da fila precisam estar aplicadas.

## 1. Em poucas palavras
O cliente abre o link, escolhe em 3 etapas e confirma. O site só mostra e envia: **quem decide é o banco**. Preço, horário e vaga são conferidos de novo ao confirmar.

| Endereço | Tela |
|---|---|
| `/<endereço>` | marcar |
| `/<endereço>?service=<id>` | marcar, com o serviço já escolhido |
| `/<endereço>/agendamento#<código>` | ver e cancelar |
| qualquer outro | "Página não encontrada" |

O código fica depois do `#`, parte que o navegador não envia ao servidor.

## 2. Pontos que o layout não resolvia
Encontrados ao detalhar. A coluna da direita é a proposta.

| # | Situação | Proposta |
|---|---|---|
| S1 | O cliente fecha a confirmação sem copiar o link e perde o acesso | Ao confirmar, o endereço do navegador já vira o link do agendamento. Recarregar, favoritar ou voltar à aba funciona |
| S2 | A internet cai depois de gravar e o cliente recarrega a página | O código é guardado na aba **antes** do envio. Ao reabrir, o site pergunta ao banco se gravou |
| S3 | O botão "voltar" do celular sairia da página e perderia tudo | Ele volta uma etapa |
| S4 | Quem marca em cima da hora já nasce fora do prazo de cancelamento | Avisar **antes** de confirmar: "Depois de confirmar, não dá para cancelar pela página" |
| S5 | O mês aberto pode não ter nenhum horário | Procurar o próximo dia livre e abrir nele. Sem nenhum até o fim da agenda, dizer isso e mostrar o contato |
| S6 | O link costuma ser aberto dentro do Instagram, onde copiar e baixar podem falhar | O link também aparece escrito, para selecionar. O calendário tem duas opções (seção 7) |
| S7 | O protótipo exige celular com 11 dígitos; o banco também aceita fixo | Aceitar 10 ou 11, como no app |
| S8 | O protótipo usa o calendário do aparelho para o nascimento, ruim para anos antigos | Campo digitado, DD/MM/AAAA |
| S9 | O protótipo busca a fonte no Google, que receberia o IP de cada visitante | A fonte fica dentro do site |
| S10 | Visitante em outro fuso | Se o relógio dele diferir do de Brasília, mostrar "Horário de Brasília" |

## 3. Abrir a página
| Situação | O que aparece |
|---|---|
| Carregando | a estrutura da página, sem textos falsos |
| Endereço errado ou página desligada | "Página não encontrada. Confira o endereço com o estabelecimento." Sem nenhum dado da empresa |
| Sem internet ou banco fora | "Não foi possível abrir a página." e "Tentar novamente" |
| Nenhum serviço disponível | "Ainda não há serviços para marcar por aqui." e o contato |
| Sem capa, logo ou cor | fundo na cor padrão, iniciais do nome no lugar do logo |
| Contato, endereço ou rede vazios | o item não aparece |

- **Links do dono:** telefone liga, endereço abre o mapa. Instagram e Facebook aceitam `@nome` ou endereço completo, mas só levam para esses sites. Qualquer outro valor não vira link.
- **Cor:** só um código de cor válido é usado. O texto sobre ela fica branco ou preto, o que for legível, e a cor escurece quando usada como texto em fundo branco.

## 4. Etapa 1: Serviços
1. Categorias abrem e fecham, uma por vez. A primeira vem aberta; sem categoria fica em "Outros", no fim.
2. Fechada, a categoria mostra quantos foram escolhidos.
3. Serviço que ninguém faz junto com os já escolhidos fica desativado: "Nenhum profissional faz junto com o que você escolheu. Marque separado."
4. **Link de serviço:** já vem marcado, com a categoria dele aberta. Se não estiver disponível, é ignorado sem aviso.
5. Limite de 20 serviços, o mesmo do banco.
6. A barra de baixo mostra o total. Com preços desligados, mostra a duração.

**Mudar os serviços depois** limpa a data e a hora, porque a duração mudou. Os dados digitados ficam. O profissional escolhido continua, se fizer todos; senão, volta para "Sem preferência" e a página diz o motivo.

## 5. Etapa 2: Profissional e horário

### 5.1 "Com quem?"
- Só aparece com a opção ligada e mais de um profissional ativo. "Sem preferência" já vem marcado.
- Quem não faz algum serviço não é opção, e uma linha explica: "Janaina não faz barba".
- Um só profissional: a pergunta não aparece.
- Trocar o profissional mantém o dia e a hora se ainda estiverem livres com ele. Senão, limpa a hora e avisa. Se o dia inteiro não servir, abre no primeiro dia livre dele.

### 5.2 Calendário
- Começa no primeiro dia com horário livre, já com os horários à mostra.
- "Hoje" vem do banco, não do aparelho.
- No mês atual, as semanas que já passaram não ocupam espaço.
- Dias sem horário ficam desativados e são lidos como "sem horários".
- As setas param no mês atual e no fim da agenda aberta.
- Cada mês é uma consulta (até 31 dias) e fica guardado por 1 minuto. Ao voltar para a aba depois disso, atualiza.
- Resposta atrasada de uma escolha anterior é descartada.

### 5.3 Horários
Manhã até 12:00, tarde até 18:00, noite depois. Período vazio não aparece.

| Situação | O que aparece |
|---|---|
| Carregando | o calendário continua no lugar, sem pular |
| Falha na consulta | "Não foi possível ver os horários." e "Tentar novamente" |
| Nenhum dia até o fim da agenda | "Sem horários livres nos próximos 60 dias." e o contato |
| O mesmo, com vários serviços | sugere também marcar separado |
| O mesmo, com profissional escolhido | sugere "Ver com qualquer profissional" |

## 6. Etapa 3: Dados e pagamento
| Campo | Na tela | Mensagem |
|---|---|---|
| Nome | sempre | "Informe seu nome." |
| Celular | sempre, com máscara; aceita colar com +55 | "Informe o celular com DDD." |
| E-mail | conforme o dono | "Informe um e-mail válido." |
| Nascimento | conforme o dono, DD/MM/AAAA | "Informe uma data válida." |
| Pergunta do dono | conforme o dono, até 200 | "Preencha este campo." |
| Observação | conforme o dono, até 300 | "Preencha este campo." |
| "Como vai pagar no dia?" | só as formas aceitas; sem nenhuma, some | "Escolha como vai pagar." |

- Os erros aparecem ao confirmar, e o foco vai para o primeiro. Cada um some ao corrigir.
- Acima do botão ficam o resumo, o aviso de uso dos dados e a regra de cancelamento: "Dá para cancelar até terça, 8 de janeiro, às 08:00", ou o aviso S4.
- Só o botão "Confirmar" envia.

### 6.1 Envio
1. O botão trava e diz "Confirmando...". Dois toques geram um envio.
2. O código nasce no navegador (256 bits) e é guardado na aba, só ele, sem nome nem telefone.
3. Sem resposta em 15 segundos, conta como falha de internet.
4. Tentar de novo usa **o mesmo código**: se o primeiro envio gravou, o banco devolve aquele agendamento.
5. Confirmado, o código sai da aba. Outro agendamento usa um código novo.

### 6.2 Cada resposta do banco
Em todas, **nada do que foi digitado se perde**.

| Resposta | O que o cliente vê |
|---|---|
| Gravado | confirmação |
| Já gravado, igual ao da tela | confirmação, como se fosse a primeira vez |
| Já gravado, diferente do da tela | confirmação do que está gravado, com "Este agendamento já estava confirmado com o que você enviou antes. Para trocar, cancele e marque de novo." Vale também se os dados pessoais mudaram desde o envio anterior |
| Já gravado, mas cancelado depois | continua na etapa 3 e avisa que o envio anterior foi cancelado; o próximo usa código novo |
| Já gravado, mas o horário passou | volta à etapa 2: "Esse horário já passou. Escolha outro." |
| `slot_taken` | volta à etapa 2, atualizada: "Esse horário acabou de ser ocupado. Escolha outro." |
| `employee_unavailable` | volta à etapa 2: "Esse profissional não está mais disponível." Nunca troca sozinho, nem quando a recusa é por preço ou campos. Em "Sem preferência", volta à etapa 1, porque ninguém faz os serviços |
| `service_unavailable` | recarrega os serviços e volta à etapa 1: "Um dos serviços não está mais disponível." |
| `changed` | fica na etapa 3, com o valor e a duração novos: "O valor mudou de R$ 48,00 para R$ 52,00. Confirme de novo." Com preço escondido, só cita a duração |
| `fields` | marca os campos apontados. Se o dono mudou o que pede, recarrega as regras e mostra o campo novo |
| `limit` | "Não foi possível marcar por aqui. Fale com o estabelecimento." e o contato. Não diz o motivo |
| `retry` | "Algo mudou neste instante. Tente de novo." |
| `not_found` | "Página não encontrada" |
| `invalid` | "Não foi possível marcar. Tente de novo.", com código novo |
| Sem internet | "Sem resposta. Verifique a internet e tente de novo. Você não será marcado duas vezes." |

## 7. Confirmação
- "Tudo certo, Ana!", com o nome **digitado**. O banco nunca devolve o nome do cadastro.
- Resumo, valor e forma de pagamento, "no estabelecimento". Com a escolha de profissional ligada, mostra quem vai atender, mesmo em "Sem preferência".
- **Copiar link:** muda para "Link copiado". Se o navegador recusar, o link aparece selecionado.
- **Adicionar ao calendário** abre duas opções: **Google Agenda** e **outro calendário** (arquivo). O evento leva empresa, serviços, data e endereço, mas **não leva o link**: agendas são compartilhadas, e quem tem o link pode cancelar.

## 8. Meu agendamento
| Situação | O que aparece |
|---|---|
| Em aberto, dentro do prazo | resumo, até quando dá para cancelar e "Cancelar agendamento" |
| Em aberto, fora do prazo | "O prazo para cancelar pela página terminou." e o contato |
| Fora do prazo, sem contato cadastrado | "Fale com o estabelecimento." |
| Cancelado, por qualquer lado | "Agendamento cancelado", sem dizer por quem |
| Já passou | "Este agendamento já passou." |
| Link errado ou incompleto | "Agendamento não encontrado. Confira o link." |
| Sem internet | mensagem e "Tentar novamente" |

- **Cancelar pede confirmação** na própria tela: "Sim, cancelar" ou "Manter". Repetir após queda de internet é seguro.
- Se o prazo acabar com a tela aberta, o banco recusa e a tela passa para "fora do prazo".
- Se o dono remarcar, o link mostra a data nova.
- "Marcar outro horário" aparece em cancelado e em já passou, só se a página ainda estiver ligada.

## 9. Acessibilidade e aparelhos
- Funciona de 320 px até computador, com zoom de 200%, sem rolagem lateral. Toques de pelo menos 44 px; em 320 px, os dias do calendário têm 37 px de largura por 44 de altura, porque sete colunas não cabem.
- Todo aviso rola até ficar visível, e durante o envio os dados ficam travados.
- Ao mudar de etapa, o foco vai para o título e o leitor de tela anuncia. Mensagens e horários carregados também são anunciados.
- Tudo funciona só com teclado. Nada depende só de cor.
- Respeita a opção do aparelho de reduzir animações.
- Navegadores: Safari 15, Chrome 100 ou mais novos.

## 10. Segurança e privacidade
- O site usa só a chave pública do Supabase e chama só as cinco funções. O teste confere que nenhuma tabela é consultada.
- Nada fica gravado no aparelho além do código, na aba, durante o envio. Sem cookies e sem rastreadores.
- Textos do dono aparecem como texto, nunca como código.
- A página do agendamento pede para não ser listada em buscadores.
- **Risco aceito:** quem tiver o link do agendamento vê e cancela. Ele fica no histórico do navegador, o que importa em aparelho compartilhado.

## 11. Como será construído
**`web/`, com `package.json` próprio:** React, Vite e TypeScript estrito. Testes com Vitest e Testing Library. Sem biblioteca de componentes, de calendário ou do Supabase: são cinco chamadas simples, e a página abre mais rápido no 4G.

| Pasta | Conteúdo |
|---|---|
| `src/services/` | as cinco chamadas; único lugar que fala com o Supabase |
| `src/models/` | tipos das respostas do banco |
| `src/screens/booking/` | marcar: as 3 etapas e a confirmação |
| `src/screens/manage/` | meu agendamento |
| `src/platform/` | endereço, aba, copiar e baixar: o que é do navegador. Só ViewModels usam |
| `src/utils/` | regras puras: datas, calendário, campos, textos e links |
| `src/components/` | botão, campo, calendário e resumo: só recebem dados e avisam toques |

**MVVM, como no app** (regra de todo front-end do projeto, em `02-architecture-mvvm.md`):

| Camada | No site | Não pode |
|---|---|---|
| Model | `services/`, `models/`, `platform/` e `utils/` | conhecer a tela |
| ViewModel | um por etapa (serviços, horário, dados) e um para "meu agendamento". Um ViewModel do fluxo guarda as escolhas, a etapa atual e o envio | ter HTML ou estilo |
| View | uma por etapa, só renderiza o que o ViewModel entrega | chamar service, ler o endereço ou a aba, decidir regra |

- Os ViewModels são testados sem renderizar a tela. Um teste (TDD-33) reprova View que importe service ou use armazenamento, endereço ou rede do navegador.
- Também como no app: sem `any`, sem `console.log`.
- `phone.ts`, `birthDate.ts` e `contrast.ts` são importados do app, sem cópia.
- O endereço e a chave pública vêm das mesmas variáveis que o app usa. Nenhuma outra variável do `.env` entra no site.

**No processo:**
| Arquivo | Mudança |
|---|---|
| `tsconfig.json`, Jest e Metro da raiz | ignorar `web/`, para o app não carregar o React do site |
| `scripts/verify.mjs` | tipos, ESLint, testes e geração do site; aceitar provas de `web/src`. Sem as dependências de `web/`, reprova e diz qual comando rodar |
| Pre-push | o `verify` de um commit também usa as dependências de `web/` |
| GitHub Actions | instalar as dependências de `web/` |
| ADR 0006 | registrar as escolhas do site |

**Para site e banco não divergirem:** `rodar.sh` passa a gravar respostas reais das cinco funções em um arquivo, e os testes do site usam esse arquivo. Se uma resposta mudar no banco, `rodar.sh` acusa. Para aceitar a mudança, rode com `GRAVAR=1`.

**Para abrir no computador:** `yarn --cwd web install` uma vez, depois `yarn --cwd web dev`, e abrir `http://localhost:5180/<endereço>`. Usa o Supabase do `.env`, então precisa das migrations aplicadas e da página ligada.

## 12. Testes
Os de `3.tdd_plan.md` para esta etapa (TDD-01 a 07, 12, 15 a 18, 20 e 21) continuam. Entram:

| ID | Confere | Critério |
|---|---|---|
| TDD-23 | Cada resposta da seção 6.2 leva à tela certa, sem perder dados | AC12, AC23, ERR-PAG-01 a 03 |
| TDD-24 | Recarregar após o envio sem resposta encontra o agendamento gravado | AC12 |
| TDD-25 | "Voltar" do navegador volta uma etapa | AC23 |
| TDD-26 | Mês sem horários abre no próximo dia livre; agenda sem nenhum mostra o contato | AC18 |
| TDD-27 | Resposta atrasada de outra escolha é descartada | AC18 |
| TDD-28 | Marcar já fora do prazo de cancelamento avisa antes | AC10 |
| TDD-29 | Link com endereço perigoso ou cor inválida não é usado | AC02 |
| TDD-30 | O evento do calendário tem data e hora certas e não leva o link do agendamento | AC09 |
| TDD-31 | Só as cinco funções são chamadas | AC02 |
| TDD-32 | Situações da seção 8, incluindo prazo que acaba com a tela aberta | AC10, ERR-PAG-04 |
| TDD-33 | MVVM: nenhuma View ou componente importa service, nem usa armazenamento, endereço ou rede do navegador | regra de MVVM |

**Eu também confiro no navegador:** o fluxo completo em 320 px, 375 px e computador, só com teclado, comparando com o layout.

**Depois, com você, no Supabase real:** ligar a página por um comando, marcar pelo site, ver na agenda do app e cancelar pelo link. Nesse teste também confirmo se o Supabase informa a conexão do visitante e meço a velocidade dos horários.

## 13. Fica para depois
- Domínio e publicação.
- Prévia com nome e foto da empresa ao colar o link no WhatsApp. Um site estático mostra a mesma prévia para todas; resolver depende da hospedagem escolhida.
- Link para a política de privacidade, que ainda não existe.
- Ligar a página pelo app: etapa 3.

## 14. Decisões aprovadas
As que mudam o que o cliente vê:
1. **S1:** o endereço do navegador vira o link do agendamento ao confirmar.
2. **S4:** avisar antes de confirmar quando já não der para cancelar.
3. **Seção 7:** o calendário tem duas opções, e o evento não leva o link de cancelamento.
4. **Seção 6.2:** no limite de agendamentos, a mensagem não diz o motivo, para não revelar dados de outra pessoa.
