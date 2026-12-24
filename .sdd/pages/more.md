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
| Agendamento pelo link | antecedência mínima, agenda aberta e prazo para cancelar |
| Equipe | lista, busca, desativados e cadastro; cada um abre a própria tela (`employee.md`) |
| Sair | confirma, encerra a sessão e apaga os dados do aparelho |

## Comportamentos
- Cada gravação envia só o que mudou e só mostra sucesso depois da resposta do banco.
- Sem os dados atuais do banco, mostra os últimos salvos e bloqueia a gravação.
- Mudar o endereço da página pede confirmação.

## 📜 Histórico de Atualizações
- **2026-08-23**: Mapeamento inicial da página de configurações.
- **2026-12-23**: Dados, horários, folgas e regras do link passam a salvar no Supabase. Saíram Integrações e Compartilhar App.
- **2026-12-24**: Funcionários virou Equipe, salva no Supabase. `WeekEditor` e `BlocksSection` também servem à tela do profissional.
- 24/12/2026 - O aviso de sair não fala mais em apagar agendamentos, que agora ficam na conta.
