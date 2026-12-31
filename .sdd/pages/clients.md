# Contexto da Tela: Clientes (`clients`)

## 📌 Identificação e Rota
- **Rota no Expo Router:** `(private)/(tabs)/clients`
- **View:** `src/screens/clients/clients.view.tsx`
- **ViewModel:** `src/screens/clients/clientsScreen.viewModel.ts`
- **Testes:** `clientsScreen.viewModel.test.ts` e `clients.view.test.tsx`, na mesma pasta
- **Spec:** `.sdd/features/clients-crud/`

## 🧩 Componentes Utilizados na Tela
- `CardClient`, `TextInputComponent` (busca)
- Modais: `CLIENT` (cadastro e edição) e `CLIENT_PROFILE` (perfil)

## ⚖️ Regras de Negócio e Comportamentos da Tela
- Busca no Supabase ao abrir e ao puxar para atualizar. O cache fica no MMKV.
- Busca por nome ou telefone com espera de 300 ms. Texto só com números compara os dígitos do telefone.
- O contador mostra o total de clientes, mesmo com a busca ativa.
- Sem cache e com falha: mensagem de erro e "Tentar novamente". Com cache: mantém a lista e avisa por toast.
- Cliente novo aparece no topo; na próxima atualização volta a ordem alfabética.
- Sair ou trocar de conta apaga clientes e serviços do aparelho.

## 📜 Histórico de Atualizações
- 22/12/2026 - Tela documentada na correção da feature `clients-crud`.
- 24/12/2026 - Cliente com agenda futura não pode ser excluído; o perfil lista os agendamentos.
