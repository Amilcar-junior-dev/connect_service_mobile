# Contexto da Tela: Mais / Configurações (`more`)

- **Rota:** `(private)/(tabs)/more`
- **View:** `src/screens/more/more.view.tsx`
- **ViewModel:** `src/screens/more/moreScreen.viewModel.ts`; cada seção tem o seu em `profile/`, `hours/`, `blocks/`, `bookingRules/` e `team/`
- **Gravação:** `src/screens/more/useSectionSave.ts`
- **Regras completas:** `.sdd/features/configuracoes-empresa/`

## Seções
Só uma fica aberta por vez, em `MoreDropdown`. Fechar não perde o que foi digitado: aparece "Não salvo".

| Seção | O que faz |
|---|---|
| Dados da empresa | nome, endereço da página, contato, localização, cor, redes, logo, capa e foto do dono |
| Horários de atendimento | expediente e um intervalo por dia, de 15 em 15 minutos; copiar para os outros dias |
| Folgas e bloqueios | dia inteiro ou período, com motivo opcional |
| Agendamento pelo link | liga e desliga a página, mostra o que falta antes de divulgar, compartilha o link e define regras, campos pedidos e formas de pagamento |
| Equipe | lista, busca, desativados e cadastro; cada um abre a própria tela (`employee.md`) |
| Avisos no celular | liga e desliga o aviso de 15 minutos antes e a notificação de agendamento não salvo; se a permissão foi negada, abre os ajustes |
| Sair | confirma, encerra a sessão e apaga os dados do aparelho |
| Excluir conta | abre a tela de exclusão (`account.md`) |

## Comportamentos
- Cada gravação envia só o que mudou e só mostra sucesso depois da resposta do banco.
- Sem os dados atuais do banco, mostra os últimos salvos e bloqueia a gravação.
- Folga nova ou horário reduzido lista os agendamentos afetados, sem mudá-los.
- Mudar o endereço da página pede confirmação.
- Ligar e desligar a página grava na hora; com configurações não salvas, não dá para ligar. Regras em `.sdd/features/pagina-agendamento/app.md`.
- Outra tela abre uma seção pelos parâmetros `section` e `request` da rota (`openBookingSettings`).

## 📜 Histórico de Atualizações
- **2026-08-23**: Mapeamento inicial da página de configurações.
- **2026-12-23**: Dados, horários, folgas e regras do link passam a salvar no Supabase. Saíram Integrações e Compartilhar App.
- **2026-12-24**: Funcionários virou Equipe, salva no Supabase. `WeekEditor` e `BlocksSection` também servem à tela do profissional.
- 24/12/2026 - O aviso de sair não fala mais em apagar agendamentos, que agora ficam na conta.
- 28/12/2026 - Agendamento pelo link: página no ar, link, "Antes de divulgar" e dados pedidos ao cliente.
- 24/12/2026 - Avisos no celular e lista de afetados por folga ou horário.
