# Testes pendentes do desenvolvedor

> Fila única do que falta testar, na ordem. Cada módulo novo entra no fim. Depois do ok, a prova vai para `provas.json` e o item sai daqui.
> Só marcar com a confirmação do desenvolvedor, item por item. Os números são os do roteiro enviado a ele em 29/12/2026.

## 1. Preparar
- [x] 1 a 3. Migrations `20261227100000_repeticao.sql` e `20261228100000_pagina_agendamento.sql` aplicadas; `isolamento.sql` mostrou `ISOLAMENTO OK` em 29/12/2026
- [ ] 4. No `.env`, `EXPO_PUBLIC_BOOKING_URL=http://localhost:5180`
- [ ] 5 e 6. `yarn --cwd web install` e `yarn --cwd web dev`, com o terminal aberto
- [ ] 7. Recompilar com `yarn ios`

Não rodar `supabase/tests/pagina.sql` no Supabase: ele troca o relógio do banco e só serve no teste local.

## 2. Agendamentos, entrega 2 (AC23 a AC26, UC07 e ERR-AGE-06)
- [ ] 8. Marcar, editar e cancelar um atendimento comum
- [ ] 9. Marcar toda semana, por um mês, e conferir na agenda
- [x] 10a. Horário ocupado na primeira data: o app explica e pede para remarcar ou cancelar antes. Confirmado pelo desenvolvedor em 29/12/2026
- [ ] 10b. Primeira data livre e uma das seguintes ocupada: ao salvar, o app mostra a data e oferece pular ou trocar o horário. Falta ele dizer se viu este caso e se concorda
- [ ] 11. Remarcar com "Só este" e com "Este e os próximos"
- [ ] 12. Cancelar com "Este e os próximos"
- [ ] 13. Criar folga em dia com atendimento e ver os afetados; repetir reduzindo o horário de um dia
- [ ] 14. Permitir os avisos e marcar para daqui a 20 minutos: o aviso chega 15 minutos antes, e tocar nele abre o agendamento
- [ ] 15. Desligar e ligar os avisos em "Mais"

## 3. Página: ligar e configurar
- [ ] 16. "Mais" → Agendamento pelo link: começa desligada; conferir "Antes de divulgar" e os atalhos
- [ ] 17. Ligar; compartilhar, copiar e abrir o link
- [ ] 18. Mudar preços, campos, pergunta e formas de pagamento, salvar e conferir na página
- [ ] 19. Em Serviços, copiar o link de um serviço e abrir: ele já vem marcado
- [ ] 20. Desligar e recarregar: a página sai do ar. Ligar de novo

## 4. Página: cliente e dono
- [ ] 21. Reteste, com o app parado na Home. Marcar pela página: em até 1 minuto, sem tocar em nada, o sino mostra 1, e o atendimento aparece com "Pelo link"
- [ ] 22. Abrir o aviso e os detalhes: observação, resposta e pagamento previsto; o número some
- [ ] 23. Concluir: a forma prevista já vem marcada
- [ ] 24. Marcar outro, copiar o link dele e cancelar em outra aba: "Cancelado pelo cliente"
- [ ] 25. Desfazer esse cancelamento no app pede confirmação
- [ ] 26. Marcar no app: o horário some da página para aquele profissional
- [ ] 27. Ocupar pelo app o horário escolhido na página antes de confirmar: aparece "acabou de ser ocupado"
- [ ] 28. Sair e entrar: os avisos continuam vistos

## 5. Aparência
- [ ] 29. Repetição, avisos, detalhes e seção do link nos temas claro e escuro
- [ ] Seção do link com os dois blocos separados (ajuste pedido em 29/12/2026)
- [ ] 30. Reteste: a rodinha não fica mais presa ao voltar para os avisos e para a Home; só aparece ao puxar (corrigido em 29/12/2026)
- [ ] Novo Agendamento: data sem hora aparece em cinza, como os outros campos vazios (ajuste de 29/12/2026)

## 6. Melhorias da agenda (`melhorias-agenda`)
Não há migration. Basta abrir o app na branch `feat/melhorias-agenda`. **Tudo passou em 31/12/2026.**
- [x] 31. Home: tocar em um dia com atendimentos. Ele aparece aberto; os seguintes, até domingo, fechados. Abrir outro dia não fecha o primeiro
- [x] 32. "Ver próxima semana" acrescenta dias, e o "+" de um deles abre o formulário com aquela data
- [x] 33. Olho ao lado do sino: esconde os valores do resumo, dos dias, dos cards e de "Para concluir". Fechar e abrir o app: continua escondido
- [x] 34. Filtro: escolher um profissional, uma situação e "Pelo link"; tirar um pela etiqueta; limpar. Com 6 ou mais profissionais, a busca aparece
- [x] 35. Novo agendamento: escolher cliente e serviço, fechar o app por completo e reabrir. Tudo continua preenchido
- [x] 36. "Limpar": cancelar mantém; confirmar esvazia
- [x] 37. Com algo preenchido, tocar no "+" de um dia: testar Continuar e Começar outro
- [x] 38. Preencher, ir para Clientes e esperar 10 minutos com o app aberto: aparece o alerta do app, uma vez, e tocar abre o formulário
- [x] 39. Preencher, bloquear o celular e esperar 10 minutos: aparece a notificação, sem nome de cliente. Ao voltar ao app, o alerta não se repete
- [x] 40. Home, janela de filtros e alerta nos temas claro e escuro

## 7. Depois
- [ ] Depois do passo 21, no Supabase: conferir se a conexão do visitante é informada (limite de pedidos) e medir a velocidade dos horários, com a consulta preparada pela IA
- [ ] Com a página publicada, no iPhone (Safari): repetir o passo 27 e percorrer com leitor de tela (AC13)
- [ ] VoiceOver no sino e na seção "Agendamento pelo link"
- [ ] Android, se houver aparelho: ícone do aviso

## 8. Conta, entrega 1 (`conta`)
Use uma conta criada só para isto: a exclusão cancela os atendimentos futuros, e eles não voltam. **Confirmados pelo desenvolvedor em 31/12/2026, menos 50 e 52.**
- [x] 41. Rodar a migration `20261231100000_exclusao_conta.sql` no SQL Editor **antes** de abrir o app. Sem ela, entrar dá erro
- [x] 42. Com sua conta de sempre: entrar, fechar e reabrir. Vai direto para a Home
- [x] 43. Criar uma conta nova e, no meio da configuração, fechar o app por completo. Ao reabrir, volta para a configuração, não para a Home
- [x] 44. Na configuração, tocar em "Sair": Cancelar não faz nada; Sair leva ao login
- [x] 45. Entrar de novo, concluir, marcar 2 atendimentos futuros e ligar a página
- [x] 46. "Mais" → "Excluir conta": mostra a data e os 2 atendimentos; o botão só libera com EXCLUIR digitado
- [x] 47. Confirmar: volta ao login com o aviso, e o link da página não abre mais
- [x] 48. Entrar de novo: aparece só "Sua conta será excluída em…", e voltar não abre a Home
- [x] 49. "Cancelar exclusão": clientes, equipe, serviços e página voltam; os 2 atendimentos continuam cancelados
- [ ] 50. Se tiver outro aparelho com a mesma conta aberta: depois do pedido, ele sai das telas do app ao voltar para o primeiro plano
- [x] 51. Telas novas legíveis nos temas claro e escuro (AC19)
- [ ] 52. Função de limpeza e agendamento diário: `.sdd/features/conta/publicar-limpeza.md`, passos 2 a 4 (AC16)
