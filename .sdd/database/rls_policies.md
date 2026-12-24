# Regras de acesso (RLS)

Fonte: `supabase/migrations/`. Este arquivo só explica a intenção.

- Toda tabela tem RLS ligado e uma regra `to authenticated`, com `using` e `with check`: cada dono só acessa a própria empresa.
- **Não existe leitura pública.** A página de agendamento usará funções próprias, que devolvem só o necessário.
- `services` só aceita categoria da mesma empresa; `appointments` só aceita cliente e profissional da mesma empresa.
- `schedule_blocks` (folgas) só aceita profissional da mesma empresa; visitantes não têm acesso.
- Arquivos: ver `storage_buckets.md`.

## Teste
`supabase/tests/rodar.sh` cria um Postgres local descartável, aplica as migrations duas vezes e roda `isolamento.sql` com duas contas e um visitante. Também confirma que o teste acusa as regras antigas.
Tabela nova precisa de `grant` para `authenticated` e `service_role`: projetos novos do Supabase não liberam sozinhos.
Toda tabela nova entra em uma migration e em `isolamento.sql`.
