# Regras de acesso (RLS)

Fonte: `supabase/migrations/`. Este arquivo só explica a intenção.

- Toda tabela tem RLS ligado e uma regra `to authenticated`, com `using` e `with check`: cada dono só acessa a própria empresa.
- **Não existe leitura pública.** A página de agendamento usará funções próprias, que devolvem só o necessário.
- `services` só aceita categoria da mesma empresa; `appointments` só aceita cliente e profissional da mesma empresa.
- `schedule_blocks` (folgas) só aceita profissional da mesma empresa; visitantes não têm acesso.
- `employee_services` só aceita profissional e serviço da mesma empresa. `employees` não pode ser apagada pelo app, só desativada; o banco mantém ao menos um ativo e um único dono por empresa.
- `set_employee_services` roda com as permissões de quem chama; visitante não a executa.
- `appointment_services` só aceita agendamento e serviço da mesma empresa. `appointments` e `clients` não podem ser apagadas pelo app. `save_appointment` roda com as permissões de quem chama.
- `save_appointment_series` e `cancel_appointments` também rodam com as permissões de quem chama e gravam tudo ou nada.
- Arquivos: ver `storage_buckets.md`.

## Teste
`supabase/tests/rodar.sh` cria um Postgres local descartável, aplica as migrations duas vezes e roda `isolamento.sql` com duas contas e um visitante. Também confirma que o teste acusa as regras antigas.
Tabela nova precisa de `grant` para `authenticated` e `service_role`: projetos novos do Supabase não liberam sozinhos.
Toda tabela nova entra em uma migration e em `isolamento.sql`.
