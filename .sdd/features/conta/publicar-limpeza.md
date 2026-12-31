# Publicar a exclusão de conta no Supabase

Feito pelo desenvolvedor, nesta ordem. Nada aqui apaga contas na hora: a limpeza só alcança pedidos com mais de 30 dias.

## 1. Migration
No SQL Editor, cole e rode o conteúdo de `supabase/migrations/20261231100000_exclusao_conta.sql`. Resposta esperada: `Success. No rows returned`.

O app novo depende dela: sem a migration, entrar na conta mostra erro.

## 2. Função
O segredo é uma senha só desta tarefa. Gere, guarde e não envie a ninguém:

```bash
openssl rand -hex 32
```

No painel, em **Edge Functions → Secrets**, crie `LIMPEZA_SECRET` com esse valor. Depois, na pasta do projeto:

```bash
supabase login
```

```bash
supabase functions deploy limpar-contas --use-api
```

O segundo comando pergunta qual é o projeto. `supabase/config.toml` já desliga a conferência de login desta função, porque ela confere o próprio segredo.

## 3. Agendamento diário
Em **Integrations**, ative **Cron** (`pg_cron`) e `pg_net`. No SQL Editor, troque os dois valores e rode:

```sql
select vault.create_secret('https://SEU-PROJETO.supabase.co', 'limpeza_url');
select vault.create_secret('SEGREDO-GERADO', 'limpeza_secret');

-- 6h UTC, 3h em São Paulo
select cron.schedule('limpar-contas', '0 6 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'limpeza_url') || '/functions/v1/limpar-contas',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-limpeza-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'limpeza_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
$$);
```

## 4. Conferir (AC16)
Use só uma conta criada para o teste, com uma foto enviada.

1. No app, peça a exclusão dessa conta.
2. No SQL Editor, antecipe a data, trocando o e-mail:

```sql
update public.account_deletions set purge_at = now()
where user_id = (select id from auth.users where email = 'EMAIL-DA-CONTA-DE-TESTE');
```

3. Rode o `select net.http_post(...)` do passo 3 sozinho.
4. Em **Authentication → Users**, a conta sumiu; em **Storage → company-assets**, a pasta da empresa também. As outras contas continuam.
5. Em **Edge Functions → limpar-contas → Logs**, a chamada terminou com 200. Com 500, alguma conta ficou para o dia seguinte.
