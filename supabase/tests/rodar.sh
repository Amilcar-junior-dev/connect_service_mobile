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
  union all select (to_jsonb(e) - array['is_owner', 'all_services', 'working_hours'])::text from public.employees e where to_jsonb(e)->>'is_owner' is distinct from 'true' union all select to_jsonb(k)::text from public.clients k
  union all select (to_jsonb(a) - array['original_price', 'allow_conflict', 'payment_method', 'series_id'])::text from public.appointments a union all select to_jsonb(o)::text from storage.objects o) x;
Q
}

sql postgres < tests/supabase_simulado.sql
copiar postgres atual

echo "1. Banco novo, migrations duas vezes"; migrar postgres; migrar postgres; isolar postgres

echo "2. Cópia da estrutura real"; sql atual < tests/banco_atual.sql; antes=$(contar atual)
# Só as tabelas novas, com as regras de acesso antigas nas demais
copiar atual antigo; sql antigo < migrations/20261223100000_configuracoes_empresa.sql; sql antigo < migrations/20261224100000_equipe.sql; sql antigo < migrations/20261225100000_agendamentos.sql; sql antigo < migrations/20261226100000_sem_encaixe.sql; sql antigo < migrations/20261227100000_repeticao.sql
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

echo "   Dono na equipe de empresa que já existia"
[ "$(echo "select count(*) filter (where is_owner), count(*) from public.employees" | sql atual)" = "1|2" ] || { echo "ERRO: dono na equipe"; exit 1; }

echo "   Dois aparelhos desativando os dois últimos profissionais ao mesmo tempo"
copiar postgres dupla; sql dupla <<'Q'
insert into auth.users (id, email) values ('e0000000-0000-4000-8000-000000000001', 'dupla@teste.local');
insert into public.companies (id, owner_id, company_name, slug, segment, team_size, service_type)
  values ('e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'Dupla', 'dupla', 'x', 'solo', 'fixed');
insert into public.employees (company_id, name) values ('e0000000-0000-4000-8000-000000000002', 'Outro');
Q
echo "begin; update public.employees set active = false where not is_owner; select pg_sleep(2); commit;" | sql dupla >/dev/null & primeiro=$!
sleep 1
if saida=$(echo "update public.employees set active = false where is_owner" | sql dupla 2>&1); then echo "ERRO: os dois foram desativados"; exit 1; fi
wait "$primeiro"
echo "$saida" | grep -q "precisa de um profissional ativo" || { echo "$saida"; exit 1; }

echo "   Dois aparelhos marcando o mesmo horário ao mesmo tempo"
copiar postgres agenda; sql agenda <<'Q'
insert into auth.users (id, email) values ('e0000000-0000-4000-8000-000000000001', 'agenda@teste.local');
insert into public.companies (id, owner_id, company_name, slug, segment, team_size, service_type)
  values ('e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'Agenda', 'agenda', 'x', 'solo', 'fixed');
insert into public.services (id, company_id, name) values ('e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000002', 's');
insert into public.clients (id, company_id, name, phone) values ('e0000000-0000-4000-8000-000000000006', 'e0000000-0000-4000-8000-000000000002', 'k', '11999999999');
Q
marcar="select public.save_appointment(null, company_id, 'e0000000-0000-4000-8000-000000000006', id, current_date + 5, '10:00', array['e0000000-0000-4000-8000-000000000004']::uuid[], null, null, false) from public.employees where is_owner"
echo "begin; $marcar; select pg_sleep(2); commit;" | sql agenda >/dev/null & primeiro=$!
sleep 1
if saida=$(echo "$marcar" | sql agenda 2>&1); then echo "ERRO: o horário foi marcado duas vezes"; exit 1; fi
wait "$primeiro"
echo "$saida" | grep -q "horário está ocupado" || { echo "$saida"; exit 1; }

echo "   Marcar e desativar o profissional ao mesmo tempo"
echo "insert into public.employees (company_id, name) values ('e0000000-0000-4000-8000-000000000002', 'Outro')" | sql agenda
echo "begin; $(echo "$marcar" | sed "s/10:00/12:00/"); select pg_sleep(2); commit;" | sql agenda >/dev/null & primeiro=$!
sleep 1
echo "update public.appointments set status = 'canceled' where start_time = '10:00'" | sql agenda
if saida=$(echo "update public.employees set active = false where is_owner" | sql agenda 2>&1); then echo "ERRO: desativado com agenda"; exit 1; fi
wait "$primeiro"
echo "$saida" | grep -q "agendamentos futuros" || { echo "$saida"; exit 1; }

echo "   Encaixe feito antes da regra nova continua utilizável"
sql agenda <<'Q'
alter table public.appointments disable trigger appointments_check_slot;
insert into public.appointments (id, company_id, employee_id, appointment_date, start_time, end_time)
  select 'e0000000-0000-4000-8000-000000000009', company_id, employee_id, appointment_date, start_time, end_time
  from public.appointments where start_time = '12:00' and status = 'confirmed';
alter table public.appointments enable trigger appointments_check_slot;
update public.appointments set notes = 'x' where id = 'e0000000-0000-4000-8000-000000000009';
update public.appointments set status = 'completed' where id = 'e0000000-0000-4000-8000-000000000009';
update public.appointments set status = 'confirmed' where id = 'e0000000-0000-4000-8000-000000000009';
update public.appointments set status = 'canceled' where id = 'e0000000-0000-4000-8000-000000000009';
Q
[ "$(echo "select status || notes from public.appointments where id = 'e0000000-0000-4000-8000-000000000009'" | sql agenda)" = "canceledx" ] || { echo "ERRO: encaixe antigo"; exit 1; }

echo "   Apagar a conta apaga a agenda"
echo "delete from auth.users" | sql agenda
[ "$(echo "select count(*) from public.appointments" | sql agenda)" = "0" ] || { echo "ERRO: agenda ficou"; exit 1; }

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
FALHOU: criar empresa para outra pessoa|create policy q on public.companies for insert to authenticated with check (true); alter function public.add_owner_employee() security definer;
FALHOU: criar serviço|create policy q on public.services for insert to authenticated with check (true);
FALHOU: criar agendamento|create policy q on public.appointments for insert to authenticated with check (true);
FALHOU: ler clients|create policy q on public.clients for select to authenticated using (true);
FALHOU: ler employees|create policy q on public.employees for all to authenticated using (true) with check (true);
FALHOU: criar usuário|create policy q on public.users for insert to authenticated with check (true); grant insert on public.users to authenticated;
FALHOU: visitante cria cliente|create policy q on public.clients for insert to anon with check (true); grant insert on public.clients to anon;
FALHOU: visitante cria empresa|create policy q on public.companies for insert to anon with check (true); grant insert on public.companies to anon; alter function public.add_owner_employee() security definer;
FALHOU: visitante envia imagem|create policy q on storage.objects for insert to anon with check (true);
FALHOU: enviar para outro bucket|create policy q on storage.objects for insert to authenticated with check (true);
FALHOU: enviar para outro bucket|create policy q on storage.objects for insert to authenticated with check (bucket_id <> 'company-assets');
FALHOU: listar imagens|create policy q on storage.objects for select to authenticated using (true);
FALHOU: criar folga|create policy q on public.schedule_blocks for insert to authenticated with check (true);
FALHOU: visitante cria folga|create policy q on public.schedule_blocks for insert to anon with check (true); grant insert on public.schedule_blocks to anon;
FALHOU: ler service_categories|alter table public.service_categories disable row level security;
FALHOU: ler employee_services|create policy q on public.employee_services for select to authenticated using (true);
FALHOU: vincular serviço de B|create policy q on public.employee_services for insert to authenticated with check (true); create policy r on public.employee_services as restrictive for insert to authenticated with check (company_id in (select id from public.companies where owner_id = auth.uid()));
FALHOU: visitante lê public.employee_services|create policy q on public.employee_services for select to anon using (true); grant select on public.employee_services to anon;
FALHOU: excluir profissional|grant delete on public.employees to authenticated;
FALHOU: dono entra na equipe|drop trigger companies_add_owner_employee on public.companies;
FALHOU: marcar em horário ocupado|drop trigger appointments_check_slot on public.appointments;
FALHOU: encaixe em horário ocupado|do $q$ begin execute replace(pg_get_functiondef('public.check_appointment_slot()'::regprocedure), 'if exists (', 'if not new.allow_conflict and exists ('); end $q$;
FALHOU: desativar profissional com agenda|drop trigger employees_keep_with_appointments on public.employees;
FALHOU: excluir cliente com agenda|drop trigger clients_keep_with_appointments on public.clients;
FALHOU: ler appointment_services|create policy q on public.appointment_services for select to authenticated using (true);
FALHOU: serviço em agendamento de B|create policy q on public.appointment_services for insert to authenticated with check (true);
FALHOU: visitante lê public.appointment_services|create policy q on public.appointment_services for select to anon using (true); grant select on public.appointment_services to anon;
FALHOU: excluir agendamento|grant delete on public.appointments to authenticated;
FALHOU: excluir cliente|grant delete on public.clients to authenticated;
FALHOU: cancelar com versão antiga|do $q$ begin execute replace(pg_get_functiondef('public.cancel_appointments(uuid,uuid[],timestamptz[])'::regprocedure), 'and a.updated_at = seen.version', ''); end $q$;
FALHOU: reenvio com menos datas|do $q$ begin execute replace(pg_get_functiondef('public.save_appointment_series(uuid,uuid,uuid[],date[],timestamptz[],uuid,uuid,uuid,time,uuid[],numeric,text,numeric,integer)'::regprocedure), 'p_main_id is null and exists', 'false and exists'); end $q$;
FALHOU: repetição com data ocupada|do $q$ begin execute replace(pg_get_functiondef('public.save_appointment_series(uuid,uuid,uuid[],date[],timestamptz[],uuid,uuid,uuid,time,uuid[],numeric,text,numeric,integer)'::regprocedure), 'raise exception ''O horário está ocupado'' using errcode = ''AG001'', detail = p_dates[i]::text', 'continue'); end $q$;
FALHOU: desativar o único profissional|drop trigger employees_keep_one_active on public.employees;
Q
echo "TUDO CERTO: $n quebras acusadas"
