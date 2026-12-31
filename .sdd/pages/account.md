# Contexto das Telas: Conta

Regras completas: `.sdd/features/conta/`.

| Rota | Arquivos | O que faz |
|---|---|---|
| `/` | `src/screens/accountEntry/` | Decide para onde ir ao abrir o app. Sem resposta e sem empresa salva, mostra "Tentar novamente" e "Sair" |
| `/delete-account` | `src/screens/deleteAccount/` | Explica o que será apagado e pede para digitar EXCLUIR |
| `/account-deletion` | `src/screens/accountDeletion/` | Única tela de quem entra nos 30 dias: "Cancelar exclusão" ou "Sair" |

- As três ficam fora de `(private)`. O acesso é decidido em `src/app/_layout.tsx` com `useAccountAccess`: sem sessão ou com a exclusão pedida, as telas do app saem da pilha e o "voltar" não as reabre.
- Dentro de `(private)`, `useAccountCheck` confere a conta ao abrir e ao voltar para o app; sem internet, tenta a cada 30 segundos.
