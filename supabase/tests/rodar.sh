#!/bin/sh
# Testa as migrations em um Postgres local descartável (Docker). Não acessa o Supabase.
set -eu
cd "$(dirname "$0")/.."
nome="connect-service-teste-$$"
docker run --rm -d --pull never --name "$nome" --network none --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine >/dev/null
trap 'docker stop -t 1 "$nome" >/dev/null' EXIT
n=0
until docker exec "$nome" pg_isready -h 127.0.0.1 -U postgres -q; do
  n=$((n + 1)); [ "$n" -lt 60 ] || { echo "Postgres não iniciou"; exit 1; }; sleep 0.5
done
sql() { docker exec -i "$nome" psql -h 127.0.0.1 -U postgres -d "$1" -v ON_ERROR_STOP=1 -qAt; }
migrar() { for f in migrations/*.sql; do { echo "set client_min_messages = warning;"; cat "$f"; } | sql "$1" || { echo "ERRO em $f"; exit 1; }; done; }

isolar() { saida=$(sql "$1" < tests/isolamento.sql 2>&1) && [ "$saida" = "ISOLAMENTO OK" ] || { echo "$saida"; exit 1; }; echo "$saida"; }
copiar() { docker exec "$nome" createdb -h 127.0.0.1 -U postgres -T "$1" "$2"; }
contar() { sql "$1" <<'Q'
select md5(string_agg(t, '' order by t)) from (
  select u::text t from public.users u union all select (to_jsonb(c) - array['about', 'contact_email', 'contact_phone', 'instagram', 'facebook', 'logo_url', 'cover_url', 'primary_color',
    'booking_min_notice_minutes', 'booking_window_days', 'cancel_deadline_minutes'])::text from public.companies c
  union all select to_jsonb(c)::text from public.service_categories c union all select to_jsonb(s)::text from public.services s
  union all select to_jsonb(e)::text from public.employees e union all select to_jsonb(k)::text from public.clients k
  union all select to_jsonb(a)::text from public.appointments a union all select to_jsonb(o)::text from storage.objects o) x;
Q
}

sql postgres < tests/supabase_simulado.sql
copiar postgres atual

echo "1. Banco novo, migrations duas vezes"; migrar postgres; migrar postgres; isolar postgres

echo "2. Cópia da estrutura real"; sql atual < tests/banco_atual.sql; antes=$(contar atual)
# Só a tabela de folgas, com as regras de acesso antigas nas demais
copiar atual antigo; sql antigo < migrations/20261223100000_configuracoes_empresa.sql
if saida=$(sql antigo < tests/isolamento.sql 2>&1); then echo "ERRO: o teste não percebeu as regras antigas"; exit 1; fi
echo "$saida" | grep -q FALHOU || { echo "ERRO: falhou por outro motivo"; echo "$saida"; exit 1; }
echo "Antes: $(echo "$saida" | grep -m1 FALHOU)"
migrar atual; migrar atual; [ "$antes" = "$(contar atual)" ] || { echo "ERRO: dados mudaram"; exit 1; }
isolar atual

echo "   Folgas inválidas e regras do link padrão"
for valores in "'2027-01-02', '2027-01-01', null, null" "'2027-01-01', '2027-01-01', '09:00', null" "'2027-01-01', '2027-01-01', '10:00', '09:00'"; do
  if saida=$(echo "insert into public.schedule_blocks (company_id, start_date, end_date, start_time, end_time) select id, $valores from public.companies" | sql atual 2>&1); then
    echo "ERRO: folga inválida aceita: $valores"; exit 1; fi
  echo "$saida" | grep -q schedule_blocks_ || { echo "$saida"; exit 1; }
done
[ "$(echo "select booking_min_notice_minutes, booking_window_days, cancel_deadline_minutes from public.companies" | sql atual)" = "60|60|120" ] || { echo "ERRO: regras do link padrão"; exit 1; }

echo "3. Regras quebradas de propósito: o teste precisa acusar todas"
n=0
while IFS='|' read -r motivo quebra; do
  [ -n "$quebra" ] || continue
  n=$((n + 1)); copiar postgres "q$n"; echo "$quebra" | sql "q$n"
  if saida=$(sql "q$n" < tests/isolamento.sql 2>&1); then echo "ERRO, não acusou: $quebra"; exit 1; fi
  echo "$saida" | grep -qF "$motivo" || { echo "ERRO, acusou por outro motivo: $quebra"; echo "$saida"; exit 1; }
  echo "  $motivo"
done <<'Q'
permission denied for table companies|revoke select on public.companies from authenticated;
FALHOU: ler empresa|create policy q on public.companies for select to authenticated using (true);
FALHOU: criar empresa para outra pessoa|create policy q on public.companies for insert to authenticated with check (true);
FALHOU: criar serviço|create policy q on public.services for insert to authenticated with check (true);
FALHOU: criar agendamento|create policy q on public.appointments for insert to authenticated with check (true);
FALHOU: ler clients|create policy q on public.clients for select to authenticated using (true);
FALHOU: ler employees|create policy q on public.employees for all to authenticated using (true) with check (true);
FALHOU: criar usuário|create policy q on public.users for insert to authenticated with check (true); grant insert on public.users to authenticated;
FALHOU: visitante cria cliente|create policy q on public.clients for insert to anon with check (true); grant insert on public.clients to anon;
FALHOU: visitante cria empresa|create policy q on public.companies for insert to anon with check (true); grant insert on public.companies to anon;
FALHOU: visitante envia imagem|create policy q on storage.objects for insert to anon with check (true);
FALHOU: enviar para outro bucket|create policy q on storage.objects for insert to authenticated with check (true);
FALHOU: enviar para outro bucket|create policy q on storage.objects for insert to authenticated with check (bucket_id <> 'company-assets');
FALHOU: listar imagens|create policy q on storage.objects for select to authenticated using (true);
FALHOU: criar folga|create policy q on public.schedule_blocks for insert to authenticated with check (true);
FALHOU: visitante cria folga|create policy q on public.schedule_blocks for insert to anon with check (true); grant insert on public.schedule_blocks to anon;
FALHOU: ler service_categories|alter table public.service_categories disable row level security;
Q
echo "TUDO CERTO: $n quebras acusadas"
