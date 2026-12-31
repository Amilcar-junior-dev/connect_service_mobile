# Etapa 1, Banco: Página de Agendamento

**Situação:** aprovada pelo desenvolvedor em 28/12/2026 e programada em `20261228100000_pagina_agendamento.sql`. Ainda não aplicada no Supabase.
**Entrega:** uma migration e seus testes. Não muda o app nem o site.
**Depende de:** `20261227100000_repeticao.sql` aplicada antes.

## 1. Em poucas palavras
O visitante continua sem acesso a nenhuma tabela. Ele só pode chamar cinco funções, e cada uma confere tudo de novo antes de responder.

| Função | Para quê | Grava? |
|---|---|---|
| `page_company` | montar a página | não |
| `page_slots` | mostrar os horários livres | não |
| `page_book` | marcar | sim |
| `page_booking` | ver o próprio agendamento | não |
| `page_cancel` | cancelar o próprio agendamento | sim |

**O que não muda:** tabelas, regras de acesso, gatilhos e funções atuais. As colunas novas têm padrão ou aceitam vazio, e o app instalado continua funcionando. Única exceção: `keep_one_active_employee` (Equipe) ganha uma trava mais leve, com a mesma regra, para a página e o app não travarem um ao outro.

## 2. Regras que valem para todas
1. **Recusa é resposta, não erro.** Volta `{ ok: false, reason: ... }`. Um erro faria o Postgres desfazer tudo, inclusive o registro da tentativa.
2. **"Agora" e "hoje" são do banco**, no fuso de Brasília. O relógio do visitante não conta.
3. **Endereço inexistente e página desligada dão a mesma resposta:** `not_found`.
4. **Nada enviado é aceito sem conferência**, mesmo que o site já tenha conferido.
5. **Só a página usa:** `anon` executa as cinco. Funções auxiliares não são liberadas a ninguém de fora.
6. Rodam como dono do banco (`security definer`), com `search_path` vazio.

## 3. Colunas novas

### `companies`
| Coluna | Tipo e padrão | Regra |
|---|---|---|
| `booking_page_enabled` | sim/não, **não** | página ligada |
| `booking_show_prices` | sim/não, sim | mostrar preços |
| `booking_choose_employee` | sim/não, sim | cliente escolhe o profissional |
| `booking_email_field` | texto, `optional` | `off`, `optional` ou `required` |
| `booking_birth_field` | texto, `off` | idem |
| `booking_notes_field` | texto, `optional` | idem |
| `booking_question_field` | texto, `off` | idem; ligada, exige `booking_question` |
| `booking_question` | texto, vazio | até 80 caracteres |
| `booking_payment_methods` | lista, `pix, credit, cash` | só `pix`, `credit`, `debit` e `cash`; vazia esconde a pergunta |
| `booking_seen_at` | data e hora, vazio | usado pelo sino, na etapa do app |

### `appointments`
| Coluna | Tipo e padrão | Regra |
|---|---|---|
| `source` | texto, `app` | `app` ou `link`. Os atuais ficam `app` |
| `manage_hash` | texto único, vazio | resumo do código do cliente, nunca o código |
| `expected_payment_method` | texto, vazio | escolha do cliente. `payment_method` segue sendo o que foi pago |
| `client_name_given` | texto, vazio | nome digitado, só quando difere do cadastro |
| `client_notes` | texto, vazio | até 300 caracteres |
| `client_question`, `client_answer` | texto, vazio | pergunta como estava no dia; resposta até 200 |
| `link_canceled_at` | data e hora, vazio | quando o cliente cancelou |

**Desfazer um cancelamento no app** limpa `link_canceled_at`, por um gatilho próprio. Sem isso, o agendamento ativo continuaria no sino como cancelado.

### `booking_attempts`
Empresa, resumo do endereço de conexão e horário. Linhas com mais de 24 horas são apagadas a cada nova tentativa. Ninguém de fora lê ou grava.

## 4. `page_company(endereço)`
**Devolve**
- Empresa: nome, descrição, telefone e e-mail de contato, endereço, redes, logo, capa e cor.
- Regras: antecedência, agenda aberta, prazo para cancelar, campos pedidos, pergunta, formas aceitas e a data de hoje.
- Serviços: identificador, nome, descrição, categoria, duração, imagem e preço.
- Profissionais ativos: identificador, nome, foto e serviços que faz.

**Nunca devolve:** nome e e-mail de login do dono, telefone da equipe, horários de trabalho, folgas e seus motivos, clientes ou agenda.

| Situação | Resposta |
|---|---|
| Preços desligados | preço vazio; nem o código da página mostra o valor |
| Escolha do profissional desligada | só o que cada um faz, sem identificador, nome ou foto. O site precisa disso para saber quais serviços combinam |
| Serviço inativo, sem duração ou que ninguém ativo faz | não aparece |
| Serviço sem categoria | vem sem categoria; o site mostra em "Outros" |
| Só um profissional ativo | vem igual; o site não faz a pergunta |

## 5. `page_slots(endereço, serviços, profissional, de, dias)`
Devolve os dias com seus horários livres. **Não diz quem está livre nem por que um horário não está.**

### 5.1 Conferências, nesta ordem
| # | Confere | Se falhar |
|---|---|---|
| 1 | página existe e está ligada | `not_found` |
| 2 | de 1 a 31 dias; de 1 a 20 serviços | `invalid` |
| 3 | serviços ativos, da empresa e com duração | `service_unavailable` |
| 4 | profissional informado: ativo, faz todos e a escolha está ligada | `employee_unavailable` |

Serviço repetido na lista conta uma vez.

### 5.2 Cálculo de cada dia, por profissional
1. **Dia permitido:** de hoje até hoje + agenda aberta, inclusive.
2. **Expediente:** sem horário próprio, vale o da empresa, com o intervalo dela. Com horário próprio, vale a parte que cabe no da empresa, **com o intervalo só dele**.
3. **Intervalo na ponta** deixa de ser intervalo e encurta o expediente.
4. **Horários de 15 em 15 minutos**, a partir do início do expediente.
5. **O atendimento inteiro** precisa caber no expediente e terminar antes da meia-noite.
6. **Não pode cruzar** intervalo, folga da empresa, folga do profissional nem atendimento em aberto ou concluído. Cancelado e falta liberam. Encostar pode: terminar às 12:00 com intervalo às 12:00.
7. **Antecedência:** o início precisa ser em agora + antecedência ou depois.
8. **Sem preferência:** junta os horários de todos os que fazem os serviços.

Dia com horário ausente ou inválido no banco conta como fechado. Nunca vira erro nem horário inventado.

### 5.3 Exemplos
Atendimento de 60 minutos. A a H foram conferidos no cálculo atual do app em 28/12/2026 e viram casos de teste.

| Caso | Situação | Horários livres |
|---|---|---|
| A | Empresa 09–18, intervalo 12–13; ocupado 10:00–10:30 | 09:00, 10:30, 10:45, 11:00 e de 13:00 a 17:00: **21** |
| B | O mesmo, com aquele atendimento cancelado | de 09:00 a 11:00 e de 13:00 a 17:00: **26** |
| C | Empresa 09–18; profissional 08–14, intervalo 12–13 | de 09:00 a 11:00 e 13:00: **10** |
| D | Empresa 12:30–18; profissional 08–17, intervalo 12–13 | de 13:00 a 16:00: **13** |
| E | Empresa 09–18, intervalo 12–13; folga 15–16 | de 09:00 a 11:00, de 13:00 a 14:00 e de 16:00 a 17:00: **19** |
| F | Folga o dia todo, empresa fechada ou horário inválido | **nenhum** |
| G | Empresa 09:10–11:00 | 09:10, 09:25, 09:40, 09:55: **4** |
| H | Empresa com intervalo 12–13; profissional 09–18, sem intervalo próprio | de 09:00 a 17:00, inclusive no almoço: **33** |
| I | Expediente de A sem atendimentos, hoje às 14:20, antecedência de 1 h | de 15:30 a 17:00: **7** |
| J | Hoje, 28/12, às 14:20, antecedência de 24 h | 29/12 a partir das 14:30 |

A antecedência (I e J) só existe na página: no app, o dono não tem esse limite.

## 6. `page_book(...)`
**Recebe:** endereço, código, serviços, profissional (ou nenhum), data, hora, nome, telefone, e-mail, nascimento, observação, resposta, forma de pagamento e o preço e a duração que estavam na tela.

### 6.1 Ordem das conferências
| # | Passo | Se falhar |
|---|---|---|
| 1 | Código no formato certo; empresa existe | `invalid` ou `not_found` |
| 2 | Entra na fila da empresa: uma marcação pela página por vez | espera |
| 3 | **Código já usado?** Devolve o que foi gravado, com `already: true`, e para aqui | se for de outra empresa, `invalid` |
| 4 | Página ligada | `not_found` |
| 5 | Limites por conexão e por empresa; dentro deles, registra a tentativa | `limit` |
| 6 | Campos | `fields`, com a lista dos que têm problema |
| 7 | Serviços | `service_unavailable` |
| 8 | Preço e duração iguais aos da tela | `changed`, com os valores novos |
| 9 | Profissional, pela regra 6.3 | `employee_unavailable` |
| 10 | O horário está livre pela regra 5.2, de 15 em 15 minutos, calculada de novo. Não depende dos botões que a página mostra | `slot_taken` |
| 11 | Cliente: até 3 futuros vindos do link e nenhum atendimento no mesmo horário | `limit` |
| 12 | Cria o cliente, se preciso, e grava com `save_appointment` | conforme 6.4 |
| 13 | Completa e-mail e nascimento vazios e guarda os dados do link | tudo ou nada |

**Por que o código vem antes de tudo:** se a internet cair depois de gravar, a nova tentativa precisa receber a confirmação, mesmo com a página já desligada ou o limite atingido.

**Por que o cliente vem depois do horário livre** (mudança da revisão, 28/12/2026): antes, bastava pedir um horário impossível, como um dia passado, para descobrir pelo telefone a agenda de alguém sem marcar nada.

### 6.2 Campos
| Campo | Regra |
|---|---|
| Nome | de 2 a 80 caracteres, com ao menos uma letra, sem espaços sobrando nem caracteres invisíveis |
| Telefone | DDD e número, com 10 ou 11 dígitos. Aceita com +55 e guarda sem |
| E-mail | formato válido, até 254 caracteres |
| Nascimento | DD/MM/AAAA, data real, de 1900 até hoje |
| Observação e resposta | até 300 e 200 caracteres |
| Pagamento | obrigatório e dentro das formas aceitas; sem formas, é ignorado |

Campo desligado é ignorado, mesmo que venha preenchido.

### 6.3 Quem atende
- **Escolhido pelo cliente:** só ele. Nunca troca por outro sem avisar.
- **Sem preferência:** entre os que fazem tudo e estão livres, o que tem menos atendimentos no dia. No empate, o cadastrado há mais tempo.
- Se o horário dele for tomado naquele instante, tenta o próximo. Sem ninguém, `slot_taken`.

### 6.4 Cliente
| Telefone | O que acontece |
|---|---|
| De cliente ativo | usa o cadastro; o nome não muda; o digitado vai para `client_name_given` se for diferente |
| De cliente excluído ou desconhecido | cria um cadastro novo |

- Se a gravação falhar, o cliente recém-criado também é desfeito.
- A resposta é igual nos dois casos: o visitante não descobre se o telefone já é cliente.
- Cliente excluído ou profissional desativado no mesmo instante: `retry` ou `employee_unavailable`, sem gravar nada.

### 6.5 Limites
| Limite | Conta | Valor |
|---|---|---|
| Por telefone | futuros em aberto **vindos do link** | 3 |
| Por conexão | todas as tentativas, na última hora | 20 |
| Por empresa | agendamentos **gravados** pelo link, na última hora | 60 |

- **Por empresa só conta o que foi gravado:** se contasse tentativas, alguém mal-intencionado bloquearia a página para todos.
- **Por conexão subiu de 10 para 20:** clientes no mesmo Wi-Fi ou na mesma operadora podem dividir o endereço.
- A tentativa barrada pelo próprio limite não conta de novo; senão, o bloqueio nunca terminaria.
- Limite e cliente ocupado dão a **mesma resposta**. Se fossem diferentes, daria para descobrir os horários de alguém pelo telefone.

## 7. `page_booking(código)`
**Devolve:** contato e visual da empresa, situação, data, hora, serviços, duração, valor, forma escolhida, profissional, se ainda pode cancelar e até quando.
**Nunca devolve:** nome, telefone ou e-mail do cliente nem a nota do dono. Quem receber o link repassado não vê dados pessoais.

| Situação | Resposta |
|---|---|
| Código errado ou inexistente | `not_found` |
| Em aberto e ainda não começou | `active` |
| Cancelado, por qualquer lado | `canceled` |
| Concluído, falta ou horário já passou | `past` |
| Página desligada ou endereço trocado | funciona igual |
| Dono remarcou | mostra a data nova |
| Preços ou escolha do profissional desligados | não mostra valor ou nome |

## 8. `page_cancel(código)`
1. Acha e trava o agendamento.
2. Já cancelado: devolve a situação, sem gravar de novo.
3. Concluído, falta ou já começou: `closed`.
4. Depois do prazo: `too_late`. **Exatamente no limite ainda pode.** Sem prazo, vale até o início.
5. Cancela, registra `link_canceled_at` e muda a versão. Se o dono estiver com ele aberto no app, a gravação dele é recusada e a tela recarrega.

Vale o prazo configurado **no momento do cancelamento**. Numa repetição, cancela só aquele dia.

## 9. Situações difíceis
| Situação | Resultado |
|---|---|
| Duas pessoas, mesmo horário e profissional | uma grava; a outra recebe `slot_taken` |
| Duas pessoas, sem preferência e dois livres | as duas gravam, cada uma com um |
| Janaina ocupada das 10:30 às 12:00, Bruno e Caio livres | o horário continua aparecendo sem preferência, com Bruno e com Caio; só some para Janaina. Some para todos quando nenhum dos que fazem o serviço está livre |
| Dono que não atende, mas segue ativo na Equipe | conta como profissional livre e a página oferece horários a mais. O aviso ao ligar a página trata isso (D23) |
| Página e app no mesmo horário | a trava atual decide; só um grava |
| Dois toques em "Confirmar" | um agendamento, por causa do código |
| Internet cai após gravar e o cliente troca o horário | recebe o que já foi gravado, com `already: true`, e o site mostra esse |
| Preço muda durante o preenchimento | `changed`; o cliente confirma de novo. Preço escondido: só a duração é conferida |
| Dono liga um campo obrigatório durante o preenchimento | `fields`; o site recarrega a página, sem apagar o que foi digitado |
| Dono cria folga ou muda o expediente | o horário é recalculado ao marcar: `slot_taken` |
| Agendamento vindo do link editado no app | mantém origem, código e dados do cliente |
| Empresa excluída | tudo sai junto; o link responde `not_found` |

## 10. Riscos aceitos
- **O telefone não é confirmado por código:** alguém pode marcar com o número de outra pessoa ou completar um e-mail vazio. Os limites reduzem; confirmar exigiria mensagem paga.
- **O endereço de conexão** vem só do cabeçalho `cf-connecting-ip`; o `x-forwarded-for` pode ser inventado pelo visitante. Conferir no Supabase real **antes de ligar a página**. Se não vier, valem os limites por telefone e por empresa. Em IPv6 conta o bloco /64.
- **Num horário realmente livre**, `limit` ainda indica que o telefone é de cliente ocupado ou no limite. Quando não indica, a tentativa vira um agendamento de verdade, que o dono vê.
- **O resumo do endereço de conexão** não é anônimo: com esforço, dá para descobrir o original. Por isso ninguém lê a tabela e ela dura 24 horas.

## 11. Testes
Todos rodam em Postgres local descartável. Os de `3.tdd_plan.md` (DB-01 a DB-33) ficam em `supabase/tests/pagina.sql` e, os de duas conexões, em `rodar.sh`. DB-06 usa `supabase/tests/horarios.json`, que o Jest também roda no app. Entre eles:

| ID | Confere |
|---|---|
| DB-22 | Preço e nomes desligados não saem em nenhuma função |
| DB-23 | Horário inválido no banco conta como fechado |
| DB-24 | Desfazer o cancelamento limpa `link_canceled_at` |
| DB-25 | Repetir o código com outros dados, página desligada ou limite atingido devolve o original |
| DB-26 | Cliente ocupado e limite têm a mesma resposta |
| DB-27 | Funções auxiliares recusadas ao visitante |
| DB-28 | Falha ao gravar não deixa cliente criado |
| DB-29 | Sem preferência: duas marcações juntas vão para profissionais diferentes |
| DB-30 | Cancelar no limite do prazo, repetido e com edição no app ao mesmo tempo |

Além deles, regras quebradas de propósito: o teste precisa acusar cada uma, como já é feito hoje. `pagina.sql` troca o relógio do banco: roda só no Postgres local, nunca no Supabase.

## 12. Decisão: intervalo dos horários
Aprovado pelo desenvolvedor em 28/12/2026 ("Aprovar com 30 min"). A página mostra de 30 em 30 minutos, a partir do início do expediente, e também o primeiro horário livre depois de cada atendimento, intervalo ou folga. No caso A, os 21 horários viram 12: 09:00, 10:30, 11:00 e de 13:00 a 17:00 de 30 em 30.

**Não conflita com os 15 minutos do app.** O que bloqueia é o período ocupado, não o botão. `page_slots` filtra o que aparece, e `page_book` confere pela regra completa. Sem essa separação, um horário mostrado por vir logo depois de um atendimento seria recusado se esse atendimento fosse cancelado durante o preenchimento.
