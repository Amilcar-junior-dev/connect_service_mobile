# Etapa 3: App

**Situação:** aprovada pelo desenvolvedor em 28/12/2026; em programação.
**Visual:** `layout-app.html`, nesta pasta, com cada tela nos temas claro e escuro.
**Depende de:** as migrations de repetição e da página aplicadas no Supabase. Esta etapa **não precisa de migration nova**.

## 1. Em poucas palavras
O dono liga e configura a página, compartilha o link e vê no app o que chegou por ela.

| Tela | O que muda |
|---|---|
| Mais → Agendamento pelo link | ligar, compartilhar e configurar |
| Serviços | o link geral e o de cada serviço passam a respeitar a página |
| Home | o sino passa a funcionar |
| Avisos da página (nova) | novos agendamentos e cancelamentos pelo link |
| Detalhes do agendamento | origem, dados do cliente e forma de pagamento prevista |

## 2. Furos encontrados e como ficam
| ID | Furo | Correção |
|---|---|---|
| P1 | O app monta o link com `connectservice.com.br`, domínio **ainda não registrado**. O dono divulgaria um link morto, ou de outra pessoa que registrasse o nome antes | O endereço do site vira uma configuração, `EXPO_PUBLIC_BOOKING_URL`. Vazia, o app diz "O site ainda não foi publicado" e não copia |
| P2 | Sem um endereço de teste, não dá para testar tudo antes do domínio | A mesma configuração aceita o endereço local do site (seção 9) |
| P3 | Sem endereço da empresa, o app copia `/agendamento`, que não existe | Não copia e avisa |
| P4 | Marcar "visto" com o relógio do celular esconderia um agendamento que chegasse durante a leitura | Marca até o aviso mais novo que foi **mostrado**, com o horário do banco |
| P5 | Cliente cancela, e o dono toca em "Desfazer": o agendamento volta sem o cliente saber | Avisa que foi o cliente quem cancelou e pede confirmação |
| P6 | Agendamento marcado e cancelado pelo cliente antes de o dono ver geraria dois avisos | Um só, como "Cancelado pelo cliente" |
| P7 | App novo com banco antigo: a agenda inteira pararia de carregar | Aplicar as migrations **antes** de instalar o app novo. Fica no topo do roteiro de testes |
| P8 | Ligar a página com mudanças não salvas publicaria regras diferentes das que estão na tela | Ligar fica bloqueado até salvar ou desfazer |
| P9 | A página pode ir ao ar sem nada para oferecer | Lista "Antes de divulgar", com atalhos (seção 3.2) |

## 3. Mais → Agendamento pelo link
### 3.1 Página no ar
- No topo da seção: "Página no ar" ou "Página desligada", e um botão para mudar.
- Ligar e desligar grava na hora, separado do "Salvar regras". A tela só muda depois da resposta do banco.
- A seção tem dois blocos com borda (pedido do desenvolvedor em 29/12/2026): este, com "Este botão vale na hora, sem precisar salvar.", e "Regras da página", com "As mudanças daqui só valem depois de tocar em Salvar regras."
- **Desligar** pede confirmação: "Ninguém consegue marcar pelo link. Quem já marcou continua podendo ver e cancelar."
- Sem os dados atuais do banco, fica bloqueado, como as outras seções.

### 3.2 Antes de divulgar
Aparece com a página ligada ou desligada, só com o que falta. Não impede ligar.

| Situação | Texto | Atalho |
|---|---|---|
| nenhum serviço com duração | Cadastre um serviço com duração. Sem isso, não há o que marcar | Serviços |
| empresa sem nenhum dia aberto | Defina os horários de atendimento | seção Horários |
| mais de um profissional ativo | Confira o que cada profissional faz | seção Equipe |
| mais de um ativo, e o dono é um deles | Você aparece como profissional. Se não atende, desative-se na Equipe | seção Equipe |
| sem telefone de contato | Preencha o telefone: é ele que o cliente usa fora do prazo | seção Dados |

Os dois itens da equipe são lembretes: ficam até o dono tocar em "Já conferi", guardado no aparelho e apagado ao sair da conta. Voltam se a quantidade de profissionais ativos mudar.

### 3.3 Link
- Com a página ligada: o endereço, "Compartilhar", "Copiar" e "Abrir" (vê como o cliente).
- Com a página desligada: no lugar deles, "Ligue a página para compartilhar o link".
- O link usa o endereço **salvo**, nunca o que está sendo digitado em "Dados da empresa".
- "Compartilhar" abre a janela do celular. Fechá-la sem enviar não mostra erro.

### 3.4 Configurações
| Opção | Valores | Começa em |
|---|---|---|
| Antecedência mínima, agenda aberta e prazo para cancelar | como hoje | como hoje |
| Mostrar preços | sim ou não | sim |
| Cliente escolhe o profissional | sim ou não; só aparece com mais de um ativo | sim |
| E-mail, observação | não pedir, opcional, obrigatório | opcional |
| Data de nascimento | não pedir, opcional, obrigatório | não pedir |
| Pergunta sua | não pedir, opcional, obrigatório, e o texto, até 80 caracteres | não pedir |
| Formas de pagamento | Pix, crédito, débito, dinheiro | Pix, crédito e dinheiro |

- Pergunta ligada sem texto não salva: "Escreva a pergunta". Desligar a pergunta guarda o texto.
- Sem nenhuma forma de pagamento, a página não pergunta, e a tela avisa isso.
- Grava só o que mudou. Pergunta e texto vão sempre juntos, porque o banco confere os dois.
- Mudanças não salvas mostram "Não salvo", como hoje, e bloqueiam ligar a página (P8).
- A cor da página continua só em "Dados da empresa". O layout mostrava também aqui, mas dois lugares para a mesma cor confundem.

## 4. Serviços
- "Compartilhar página agendamento" e "Copiar Link" de cada serviço usam o mesmo montador de link da seção 3.3.
- Página desligada: "Ligue a página em Mais para usar o link", sem copiar.
- Some o texto "Disponível em breve".

## 5. Sino
### 5.1 Contador
- No topo da Home, com a quantidade de avisos não vistos. Acima de 9, mostra "9+". Sem novos, só o ícone.
- Busca ao abrir ou voltar para a Home, ao voltar para o app e ao puxar a lista. A rodinha só aparece ao puxar: ligada por busca automática, ficava presa no iPhone (29/12/2026).
- Com a Home aberta e o app em uso, busca avisos e agenda a cada 1 minuto (decidido pelo desenvolvedor em 29/12/2026). Para ao sair da Home ou do app, pula se já houver busca em andamento e, sem internet, não pisca a mensagem de erro. Não há aviso com o app fechado: exige servidor, fora da V1.
- Falha de internet mantém o último número, sem mensagem.

### 5.2 Tela "Avisos da página"
- Dos últimos 30 dias, até 50, do mais novo para o mais antigo. Os não vistos vêm destacados.
- Cada um mostra: "Novo agendamento" ou "Cancelado pelo cliente", nome, serviços, profissional, dia e hora, e há quanto tempo chegou.
- O aviso acompanha o agendamento: se o dono já cancelou ou remarcou, mostra a situação e o horário atuais.
- Tocar abre os detalhes.

| Situação | O que aparece |
|---|---|
| carregando pela primeira vez | indicador |
| sem avisos, página ligada | "Nada por aqui ainda. Compartilhe o link com seus clientes." e "Compartilhar" |
| sem avisos, página desligada | "Ligue a página para receber agendamentos pelo link." e o atalho |
| falha | últimos avisos salvos e "Tentar novamente" |
| sem avisos e sem saber se a página está ligada | só "Nada por aqui ainda" |
| lista com 50 | no fim, "Mostrando os 50 mais recentes. Os outros estão na agenda." |

Ao abrir, a tela busca também a empresa: a página pode ter sido ligada ou desligada em outro celular.

### 5.3 Marcar como visto
- Ao abrir a tela **com dados atuais**, marca no banco até o aviso mais novo mostrado. Sem internet, nada é marcado.
- O destaque continua enquanto a tela está aberta, para o dono saber quais eram novos.
- Só com a tela na frente: o que chega com os detalhes por cima espera o dono voltar.
- Com mais de 50 novos, os que não couberam na lista também contam como vistos (A5).
- Vale para a conta: visto em um celular, some no outro. A marca nunca volta no tempo.
- Se marcar falhar, o número continua, e a próxima abertura tenta de novo.
- Sair da conta apaga os avisos do aparelho.

## 6. Detalhes do agendamento
| Campo | Quando aparece |
|---|---|
| Etiqueta "Pelo link" | agendamento feito na página |
| "Nome informado" | o nome digitado difere do cadastro. Pode ser outra pessoa usando o telefone do cliente |
| "Observação do cliente" | preenchida. Separada da "Nota", que é do dono |
| A pergunta, como estava no dia, e a resposta | respondida |
| "Pagamento previsto" | o cliente escolheu e o atendimento está em aberto |
| "Cancelado pelo cliente em..." | cancelado pelo link |

- **Concluir:** a forma prevista já vem marcada. Dá para trocar ou desmarcar, e a escolha do dono vale mesmo se a tela recarregar.
- **Desfazer cancelamento do cliente:** "Foi o cliente que cancelou. Combine com ele antes. O link dele volta a mostrar o agendamento como confirmado."
- **Editar ou remarcar:** funciona como hoje, e o link do cliente passa a mostrar o horário novo. O app não avisa o cliente.
- Os cards da agenda mostram "Pelo link" ao lado da situação.

## 7. Como será construído
**MVVM**, como no resto do app: cada seção e tela com seu ViewModel, testado sem renderizar a View.

| Arquivo | Mudança |
|---|---|
| `src/utils/bookingLink.ts` 🆕 | único lugar que monta o link e diz por que não dá para usar |
| `src/hooks/useBookingLink.ts` 🆕 | copiar, compartilhar e abrir, para "Mais", Serviços e Avisos |
| `src/screens/more/bookingRules/` | separa em página no ar, "Antes de divulgar", link e configurações |
| `src/screens/more/moreScreen.viewModel.ts` | abrir uma seção por atalho |
| `src/services/bookingInboxService.ts` 🆕 | buscar avisos e marcar como visto |
| `src/store/useBookingInboxStore.ts` 🆕 | avisos e contador; limpo ao sair |
| `src/screens/bookingInbox/` e `src/app/(private)/booking-inbox.tsx` 🆕 | tela de avisos |
| `src/components/topSheet/` | sino e um ViewModel: hoje a View fala direto com o Supabase, contra a regra de MVVM |
| `src/screens/booking/` | campos novos, forma prevista e aviso ao desfazer |
| `src/screens/services/serviceScreen.viewModel.ts` | usa `useBookingLink` |
| `appointmentService.ts`, modelos e `database.types.ts` | colunas novas |

- Nenhuma biblioteca nativa nova: `Share`, `Linking` e `Clipboard` já vêm no React Native usado hoje.
- O código secreto do link do cliente (`manage_hash`) nunca é buscado pelo app.

## 8. Testes
| ID | Prova | Cobre |
|---|---|---|
| TDD-08 | ligar e desligar grava na hora; bloqueia sem dados atuais ou com mudança não salva; desligar confirma | AC14, AC34 |
| TDD-09 | link certo, com e sem serviço; não copia com página desligada, sem endereço ou sem site publicado | AC15, AC35 |
| TDD-10 | lista, contador, um aviso por agendamento e limpeza ao sair | AC16 |
| TDD-11 | "Pelo link" só no que veio do link | AC17 |
| TDD-13 | grava só o que mudou; pergunta sem texto não salva; escolha do profissional some com um só ativo | AC21 |
| TDD-14 | observação, resposta e nome informado nos detalhes | AC22 |
| TDD-19 | forma prevista já marcada; trocar e desmarcar valem | AC28 |
| TDD-22 | cada item de "Antes de divulgar" e "Já conferi" | AC33 |
| TDD-34 | visto até o mais novo mostrado; sem internet não marca; a marca não volta | AC36 |
| TDD-35 | desfazer cancelamento do cliente pede confirmação | AC37 |
| TDD-36 | empresa salva no aparelho antes desta versão não quebra a tela | AC21 |

Manual, no simulador e com o banco real: roteiro em `.sdd/TESTES_PENDENTES.md`.

## 9. Testar tudo antes do domínio
1. Aplicar as migrations da fila.
2. No `.env`, `EXPO_PUBLIC_BOOKING_URL=http://localhost:5180`. Não é segredo.
3. `yarn --cwd web dev` e o app no simulador. Ligar, compartilhar, abrir, marcar, ver no sino e cancelar.

Em um celular na mesma rede, troca-se `localhost` pelo endereço do computador e o site é aberto com `yarn --cwd web dev --host`.

## 10. Ordem
1. Tipos, modelos e serviços.
2. Montador de link e Serviços.
3. Seção "Agendamento pelo link".
4. Detalhes do agendamento.
5. Sino e avisos.
6. `verify`, revisão independente e roteiro de testes.

## 11. Fica para depois
- Aviso com o app fechado, para o dono e para o cliente.
- Domínio e publicação do site.
- Avisar o cliente quando o dono remarca ou cancela: entra com os lembretes por WhatsApp.

## 12. Decisões aprovadas
| ID | Decisão |
|---|---|
| A1 | Ligar e desligar grava na hora; o resto, no "Salvar regras" |
| A2 | Sem site publicado, o app não copia o link (P1) |
| A3 | "Antes de divulgar" só orienta, não impede ligar |
| A4 | A cor da página fica só em "Dados da empresa" |
| A5 | O sino mostra 30 dias, até 50 avisos |
| A6 | Desfazer cancelamento do cliente pede confirmação |
