# Contexto da Tela: Profissional (`employee`)

- **Rota:** `(private)/employee/[id]`
- **View:** `src/screens/employee/employee.view.tsx`
- **ViewModel:** `src/screens/employee/employee.viewModel.ts`; Dados, Serviços e Horário têm o seu na mesma pasta
- **Gravação:** `src/screens/employee/useEmployeeSave.ts`
- **Regras completas:** `.sdd/features/equipe/`

## Seções
| Seção | O que faz |
|---|---|
| Dados | nome, telefone opcional e foto; o dono sem foto própria usa a de "Dados da empresa" |
| Serviços | todos, inclusive os futuros, ou uma lista própria |
| Horário | segue a empresa ou tem expediente e intervalo próprios, dentro do horário dela |
| Folgas | só do profissional; usa `BlocksSection` |
| Desativar ou Reativar | sempre fica um profissional ativo; não há exclusão. Com agenda futura, lista os agendamentos para resolver antes |

## Comportamentos
- Cada gravação envia só o que mudou e só mostra sucesso depois da resposta do banco.
- Sem os dados atuais, mostra os últimos salvos e bloqueia a gravação.
- Sair com mudanças não salvas pede confirmação.

## 📜 Histórico de Atualizações
- **2026-12-24**: Criação da tela.
- 24/12/2026 - Trava de agenda futura ao desativar.
- 24/12/2026 - Lista de afetados por folga ou horário próprio.
