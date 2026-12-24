# Lembretes pelo WhatsApp: rascunho

**Situação:** adiado pelo desenvolvedor em 22/12/2026, para depois do lançamento. Antes de programar, vira uma feature própria com spec completa.

- Na hora do lembrete, o app avisa o dono e abre o WhatsApp com a mensagem pronta.
- O dono edita a mensagem em Configurações e pode voltar ao texto padrão (coluna `companies.reminder_message`).

## Mensagem padrão do lembrete
"Olá, {cliente}! Passando para lembrar do seu horário em {empresa}: {data} às {hora}. Até lá!"
As palavras entre chaves são trocadas na hora do envio. Limite de 500 caracteres. Chave desconhecida é recusada.

## Teste previsto
| TDD-28 | texto com `{telefone}`; texto vazio; restaurar | salvar mensagem | recusa; recusa; volta ao padrão | AC14 |
