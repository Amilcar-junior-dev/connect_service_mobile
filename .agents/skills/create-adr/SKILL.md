---
name: create-adr
description: Registra uma decisão técnica em .sdd/decisions. Use quando uma decisão de arquitetura, biblioteca ou banco for tomada ou quando pedirem /create-adr.
---

# Skill: create-adr

1. **Contexto:** reúna o problema, as alternativas avaliadas e a decisão. Pergunte ao desenvolvedor só o que não estiver claro na conversa.
2. **Número:** use o próximo número sequencial de `.sdd/decisions/` (ex.: `0005`).
3. **Arquivo:** crie `.sdd/decisions/<id>-<nome-da-decisao>.md` com o modelo de `.sdd/decisions/README.md`.
4. **Substituição:** se a decisão muda outra, atualize o status da antiga com um link.
5. **Regras:** se a decisão muda uma regra em vigor, atualize também o `AGENTS.md` ou o arquivo em `.agents/rules/`.
6. **Validação:** mostre o arquivo ao desenvolvedor. O status só passa a "Aprovada" com o ok dele.
