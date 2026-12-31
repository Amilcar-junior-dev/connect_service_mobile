# Mapeamento técnico: Página de Agendamento

**Feito em:** 28/12/2026, lendo as migrations e o código da branch `feat/agendamentos-entrega-2`. O banco real não foi consultado: a migration `20261227100000_repeticao.sql` ainda não foi aplicada nele.
**Responde a:** o que a página precisa, o que já existe e o que falta criar ou mudar.

**Legenda:** ✅ pronto · 🔧 existe, precisa mudar · 🆕 não existe

## 1. Resumo
- **Os dados da empresa, serviços, equipe, horários, folgas e agenda já existem.** Nenhuma tabela atual precisa ser refeita.
- **O que falta no banco é a porta de entrada do visitante:** hoje ele não acessa nada, e os horários livres só são calculados dentro do app.
- **O site é novo.** No app, quase tudo é ampliação de telas que já existem.
- **O app não precisa de biblioteca nativa nova** para esta feature.

| Parte | ✅ Pronto | 🔧 Mudar | 🆕 Criar |
|---|---|---|---|
| Banco | tabelas, travas de horário e gravação | `companies` e `appointments` ganham colunas | 1 tabela e 5 funções públicas |
| Site | regras de telefone, data e contraste, reaproveitadas do app | nada | projeto `web/` |
| App | base de "Mais", detalhes e agenda | 5 pontos | sino e aviso da equipe |
| Processo | `verify` e testes de banco | incluir `web/` e as colunas novas | nada |

## 2. Banco

### 2.1 O que cada tela usa
| Necessidade | Situação | Onde está ou o que falta |
|---|---|---|
| Nome, descrição, contato, endereço, redes, logo, capa e cor | ✅ | `companies` |
| Endereço da página | ✅ | `companies.slug`, único |
| Categorias, serviços, preço e duração | ✅ | `service_categories`, `services`. Serviço sem categoria aparece em "Outros" |
| Profissionais, foto e o que cada um faz | ✅ | `employees.all_services` e `employee_services` |
| Expediente, intervalo e folgas | ✅ | `operating_hours`, `working_hours` e `schedule_blocks` |
| Antecedência, agenda aberta e prazo para cancelar | ✅ | três colunas de `companies` |
| Imagens abertas sem login | ✅ | bucket `company-assets` já é público para leitura |
| Página ligada, preço, escolha do profissional, campos e formas aceitas | 🆕 | colunas em `companies` |
| Cálculo dos horários livres | 🆕 | só existe no app (`availability.ts` e `employeeHours.ts`) |
| Gravar o agendamento | ✅ | `save_appointment` já confere serviço, profissional, preço, duração e horário |
| Impedir dois no mesmo horário | ✅ | gatilho `check_appointment_slot` |
| Cliente por telefone, sem repetir | ✅ | índice único por empresa e telefone, entre ativos |
| Forma de pagamento escolhida | 🆕 | `payment_method` guarda o que foi **pago** e é apagado ao desfazer ou cancelar |
| Observação, pergunta e resposta | 🆕 | `notes` é a nota do dono |
| Origem, código do cliente e cancelamento pelo link | 🆕 | colunas em `appointments` |
| Limite de tentativas | 🆕 | tabela `booking_attempts` |

### 2.2 Uma migration nova
**`companies`:** `booking_page_enabled`, `booking_show_prices`, `booking_choose_employee`, `booking_email_field`, `booking_birth_field`, `booking_notes_field`, `booking_question_field`, `booking_question`, `booking_payment_methods` e `booking_seen_at` (até quando o dono já viu o sino).

**`appointments`:** `source`, `manage_hash`, `expected_payment_method`, `client_name_given`, `client_notes`, `client_question`, `client_answer` e `link_canceled_at`.

**`booking_attempts`:** empresa, resumo do endereço de conexão e horário. Nem visitante nem dono acessam.

As colunas têm valor padrão ou aceitam vazio: agendamentos e empresas atuais continuam iguais, e o app instalado hoje continua funcionando.

### 2.3 Funções
| Função | Reaproveita | Lógica nova |
|---|---|---|
| `page_company` | tabelas atuais | escolher só o que é público |
| `page_slots` | regras de `availability.ts` | reescrever em SQL. Até 31 dias por consulta |
| `page_book` | `save_appointment` e o gatilho | campos, cliente, limites e escolha do profissional |
| `page_booking` | tabelas atuais | achar pelo resumo do código |
| `page_cancel` | regra de `cancel_appointments` | prazo e registro de que veio do link |

- As funções auxiliares não podem ser executadas pelo visitante. O Postgres libera funções novas para todos: cada uma precisa de `revoke`.
- `sha256` já vem no Postgres; não é preciso ativar extensão.

## 3. App
| Item | Situação | Arquivo | O que fazer |
|---|---|---|---|
| Regras do link | 🔧 | `screens/more/bookingRules/` | já existe a seção "Agendamento pelo link": ampliar, sem criar outra |
| Salvar só o que mudou | ✅ | `useSectionSave`, `companyService.updateBookingRules` | usar como está; ampliar o tipo `BookingRules` |
| Copiar o link | 🔧 | `screens/services/serviceScreen.viewModel.ts` | já copia o link geral e o de um serviço, "Disponível em breve". Ver L4 |
| Compartilhar | 🆕 | sem tela | `Share`, que já vem no React Native |
| Detalhes do agendamento | 🔧 | `screens/booking/` | "Pelo link", nome informado, observação, resposta e forma escolhida |
| Concluir com a forma escolhida | 🔧 | `booking.viewModel.ts` | começar com `expected_payment_method` |
| Leitura do agendamento | 🔧 | `appointmentService.ts`, `appointment.model.ts` | colunas novas |
| Sino | 🔧 | `components/topSheet/topSheet.view.tsx` | o ícone já aparece na Home, mas o toque não faz nada |
| Lista de novos e cancelados | 🆕 | sem tela | serviço, estado e tela; limpar ao sair da conta |
| Aviso "Confira o que cada profissional faz" | 🆕 | seção do link | ao ligar, com mais de um profissional ativo |
| Agenda atualizada | ✅ | `useCalendarViewModel` | já busca ao abrir e ao voltar para o app |
| Tipos do banco | 🔧 | `types/database.types.ts` | atualizar depois da migration |

## 4. Site (`web/`)
| Item | Situação | Observação |
|---|---|---|
| Projeto React, Vite e TypeScript | 🆕 | `package.json` próprio; não aumenta o app |
| Visual | ✅ | `layout.html`, aprovado em 28/12/2026 |
| Telefone, data de nascimento e contraste | ✅ | importar `phone.ts`, `birthDate.ts` e `contrast.ts`, que não dependem do celular |
| Horários livres | 🆕 | vêm prontos de `page_slots`; o site não recalcula |
| Conexão com o Supabase | 🆕 | só a chave pública |

**Processo:**
- `tsconfig.json` da raiz inclui todas as pastas e o Jest também: separar `web/` dos dois.
- `verify` e GitHub Actions passam a instalar, checar e testar `web/`.
- `supabase/tests/rodar.sh` compara os dados antes e depois: acrescentar as colunas novas.

## 5. Lacunas encontradas e correção
Pontos que a spec não previa. Já foram incluídos nela, nos critérios e nos testes.

| ID | Lacuna | Correção |
|---|---|---|
| L1 | O limite de 3 agendamentos por telefone contaria os que o dono marcou. Cliente fixo, com repetição semanal, nunca conseguiria usar a página | Contar só os que vieram do link |
| L2 | Se `page_book` recusar com erro, o Postgres desfaz tudo, inclusive o registro da tentativa. O limite nunca funcionaria | Devolver a recusa como resposta, sem erro |
| L3 | Nada registra quem cancelou. O sino não saberia separar cancelamento do cliente e do dono | `link_canceled_at` |
| L4 | O app já copia links para uma página que não existe, com `/agendamento` quando falta o endereço, e um link por serviço (`?service=`) que o site não previa | Um só lugar monta o link; página desligada não copia; o site já abre com aquele serviço marcado |
| L5 | Trocar o endereço da página quebraria o link de quem já marcou | "Meu agendamento" depende só do código, não do endereço |
| L6 | O nome digitado iria para a nota do dono, que tem limite de 200 caracteres e pode ser editada | Coluna própria, `client_name_given` |
| L7 | Fora do prazo a página mostra o contato, mas o telefone da empresa é opcional | Sem contato, a mensagem orienta a falar com o estabelecimento; ao ligar a página, o app sugere preencher |

## 6. Riscos
| ID | Risco | Como tratar |
|---|---|---|
| R1 | As regras de horário passam a existir no app e no banco, e podem divergir | DB-06 usa os mesmos casos nos dois. Mudou um lado, o teste acusa |
| R2 | O limite por conexão depende do endereço que o Supabase informa, que não dá para conferir no banco local | Conferir no Supabase real. Os limites por telefone e por empresa não dependem disso |
| R3 | Todos os horários usam o fuso de Brasília. Em estados com outro fuso, antecedência e prazo ficam errados | Limitação que já existe na Agenda; decidir antes do lançamento |
| R4 | Quem marca pelo link com o app do dono fechado não gera o aviso de 15 minutos até o app ser aberto | Limitação conhecida; resolver exige envio por servidor, fora da V1 |
| R5 | O domínio `connectservice.com.br` está escrito no app, mas o registro ainda está em aberto | Fica em um só lugar, fácil de trocar |

## 7. Ordem
1. Aplicar no Supabase a migration de repetição, que já está na fila. A da página vem depois dela.
2. Banco: colunas, tabela, funções e testes.
3. Site: projeto, marcar, ver e cancelar. Até a entrega 2, a página é ligada por um comando no SQL Editor, só para teste.
4. App: configurar, link, detalhes, sino e aviso.
