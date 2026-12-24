# 📋 Catálogo de Ajustes e Débitos Técnicos (Backlog de Fixes)

Este diretório centraliza os apontamentos de melhorias, refinamentos e tratamentos de exceções identificados durante o desenvolvimento e testes do **Connect Service Mobile**.

---

## 📌 Como funciona este fluxo?
1. Cada item identificado é documentado como um arquivo individual: `AJUSTE-XXX-<slug>.md`.
2. Quando houver um volume adequado de ajustes ou ao final de uma sprint, cria-se uma branch dedicada (ex: `fix/error-handling-and-toasts`) para implementar os itens em lote.
3. Após a resolução e testes, o status no checklist abaixo é atualizado para `[x]` (Concluído).

---

## 🗂️ Lista de Ajustes

| ID | Título | Gravidade | Arquivos Afetados | Status |
|:---:|---|:---:|---|:---:|
| [**AJUSTE-001**](./AJUSTE-001-tratamento-excecoes-toast-supabase.md) | Tratamento e Sanitização de JSON bruto do Supabase no Toast Feedback | Média / UX | `src/utils/errorMapper.ts`, `src/store/useToastStore.ts` | ⏳ Pendente |

