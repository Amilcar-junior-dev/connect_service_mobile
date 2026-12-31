#!/bin/sh
# Testa as migrations em um Postgres local descartável (Docker). Não acessa o Supabase.
set -eu
# Sem argumento, roda tudo. Com um ou mais (copia, acesso, disputa, pagina, conta), só essas partes: dá para rodar em paralelo.
partes=" ${*:-copia acesso disputa pagina conta} "
parte() { case "$partes" in *" $1 "*) return 0 ;; *) return 1 ;; esac; }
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
pagina() { saida=$(docker exec -i "$nome" psql -h 127.0.0.1 -U postgres -d "$1" -v ON_ERROR_STOP=1 -v casos="$(cat tests/horarios.json)" -qAt < tests/pagina.sql 2>&1) && [ "$saida" = "PAGINA OK" ] || { echo "$saida"; return 1; }; }
conta() { saida=$(sql "$1" < tests/conta.sql 2>&1) && [ "$saida" = "CONTA OK" ] || { echo "$saida"; return 1; }; }
copiar() { docker exec "$nome" createdb -h 127.0.0.1 -U postgres -T "$1" "$2"; }
contar() { sql "$1" <<'Q'
select md5(string_agg(t, '' order by t)) from (
  select u::text t from public.users u union all select (to_jsonb(c) - array['about', 'contact_email', 'contact_phone', 'instagram', 'facebook', 'logo_url', 'cover_url', 'primary_color',
    'booking_min_notice_minutes', 'booking_window_days', 'cancel_deadline_minutes', 'booking_page_enabled', 'booking_show_prices', 'booking_choose_employee',
    'booking_email_field', 'booking_birth_field', 'booking_notes_field', 'booking_question_field', 'booking_question', 'booking_payment_methods', 'booking_seen_at'])::text from public.companies c
  union all select to_jsonb(c)::text from public.service_categories c union all select to_jsonb(s)::text from public.services s
  union all select (to_jsonb(e) - array['is_owner', 'all_services', 'working_hours'])::text from public.employees e where to_jsonb(e)->>'is_owner' is distinct from 'true' union all select to_jsonb(k)::text from public.clients k
  union all select (to_jsonb(a) - array['original_price', 'allow_conflict', 'payment_method', 'series_id', 'source', 'manage_hash',
    'expected_payment_method', 'client_name_given', 'client_notes', 'client_question', 'client_answer', 'link_canceled_at'])::text from public.appointments a union all select to_jsonb(o)::text from storage.objects o) x;
Q
}

sql postgres < tests/supabase_simulado.sql
copiar postgres atual

echo "1. Banco novo, migrations duas vezes"; migrar postgres; migrar postgres; isolar postgres; pagina postgres; echo "PAGINA OK"; conta postgres; echo "CONTA OK"

echo "   Respostas usadas nos testes do site"
respostas=../web/src/testing/banco.json; novas=$(mktemp)
{ sed '/^savepoint pronto/q' tests/pagina.sql; cat tests/respostas.sql; } | docker exec -i "$nome" psql -h 127.0.0.1 -U postgres -d postgres -v ON_ERROR_STOP=1 -v casos='{}' -qAt > "$novas"
if [ "${GRAVAR:-}" = 1 ]; then cp "$novas" "$respostas"; echo "   gravadas em web/src/testing/banco.json"; fi
diff "$respostas" "$novas" || { rm "$novas"; echo "ERRO: a resposta do banco mudou. Se foi de propósito, rode com GRAVAR=1 e confira os testes do site"; exit 1; }
rm "$novas"

n=0; p=0; c=0
if parte copia; then
echo "2. Cópia da estrutura real"; sql atual < tests/banco_atual.sql; antes=$(contar atual)
# Só as tabelas novas, com as regras de acesso antigas nas demais
copiar atual antigo; sql antigo < migrations/20261223100000_configuracoes_empresa.sql; sql antigo < migrations/20261224100000_equipe.sql; sql antigo < migrations/20261225100000_agendamentos.sql; sql antigo < migrations/20261226100000_sem_encaixe.sql; sql antigo < migrations/20261227100000_repeticao.sql; sql antigo < migrations/20261228100000_pagina_agendamento.sql
if saida=$(sql antigo < tests/isolamento.sql 2>&1); then echo "ERRO: o teste não percebeu as regras antigas"; exit 1; fi
echo "$saida" | grep -q FALHOU || { echo "ERRO: falhou por outro motivo"; echo "$saida"; exit 1; }
echo "Antes: $(echo "$saida" | grep -m1 FALHOU)"
migrar atual; migrar atual; [ "$antes" = "$(contar atual)" ] || { echo "ERRO: dados mudaram"; exit 1; }
isolar atual; conta atual; echo "CONTA OK"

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

fi

if parte acesso; then
echo "3. Regras quebradas de propósito: o teste precisa acusar todas"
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
fi

if parte disputa; then
echo "4. Página: duas conexões ao mesmo tempo"
copiar postgres web; sql web <<'Q'
insert into auth.users (id, email) values ('e0000000-0000-4000-8000-000000000001', 'web@teste.local');
insert into public.companies (id, owner_id, company_name, slug, segment, team_size, service_type, booking_page_enabled, operating_hours)
  select 'e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'Web', 'web', 'x', 'solo', 'fixed', true,
    jsonb_object_agg(d, '{"active":true,"startHours":9,"startMinutes":0,"endHours":18,"endMinutes":0}'::jsonb)
  from unnest(array['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo']) d;
insert into public.services (id, company_id, name, price) values ('e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000002', 's', 10);
insert into public.employees (id, company_id, name) values ('e0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000002', 'Outro');
insert into public.clients (id, company_id, name, phone) values ('e0000000-0000-4000-8000-000000000006', 'e0000000-0000-4000-8000-000000000002', 'k', '11999999999');
Q
outro="'e0000000-0000-4000-8000-000000000005'"
# código, telefone, profissional
web() { echo "select public.page_book('web', rpad('$1', 43, 'x'), array['e0000000-0000-4000-8000-000000000004']::uuid[], $3, current_date + 5, '10:00', 'Ana', '$2', null, null, null, null, 'pix', 10, 30)"; }
app="select public.save_appointment(null, 'e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000006', $outro, current_date + 5, '10:00', array['e0000000-0000-4000-8000-000000000004']::uuid[], null, null, false)"
# banco, primeiro comando (segura 1 s), segundo comando: mostra a resposta do segundo
disputa() {
  copiar web "$1"; echo "begin; $2; select pg_sleep(1.5); commit;" | sql "$1" >/dev/null & um=$!
  sleep 0.7; echo "$3" | sql "$1" 2>&1 || true; wait "$um"
}
quantos() { echo "select count(*) || '/' || count(distinct employee_id) from public.appointments where status <> 'canceled'" | sql "$1"; }
exige() { echo "$2" | grep -q "$3" && [ "$(quantos "$1")" = "$4" ] || { echo "ERRO: $1: $2 ($(quantos "$1"))"; exit 1; }; echo "   $5"; }
exige w1 "$(disputa w1 "$(web a 11988880001 "$outro")" "$(web b 11988880002 "$outro")")" slot_taken 1/1 "mesmo horário e profissional: um grava"
exige w2 "$(disputa w2 "$(web a 11988880001 null)" "$(web b 11988880002 null)")" '"ok": true' 2/2 "sem preferência: um para cada profissional"
exige w3 "$(disputa w3 "$app" "$(web b 11988880002 "$outro")")" slot_taken 1/1 "app primeiro: página recusa"
exige w4 "$(disputa w4 "$(web a 11988880001 "$outro")" "$app")" "horário está ocupado" 1/1 "página primeiro: app recusa"
exige w5 "$(disputa w5 "$(web a 11988880001 "$outro")" "$(web a 11988880001 "$outro")")" '"already": true' 1/1 "dois toques: um agendamento"
exige w6 "$(disputa w6 "$app" "$(web b 11988880002 null)")" '"ok": true' 2/2 "app ocupa um: página usa o outro"
[ "$(echo "select count(*) from public.clients where phone = '11988880002'" | sql w3)" = 0 ] || { echo "ERRO: w3: cliente ficou sem agendamento"; exit 1; }
echo "   recusa na hora de gravar: cliente novo é desfeito"
desligar="update public.employees set active = false where id = $outro"
exige w8 "$(disputa w8 "$desligar" "$(web b 11988880002 "$outro")")" employee_unavailable 0/0 "profissional desativado no instante: recusa"
exige w9 "$(disputa w9 "update public.clients set active = false where phone = '11999999999'" "$(web b 11999999999 "$outro")")" '"retry"' 0/0 "cliente excluído no instante: tentar de novo"
# A página já segurou a empresa quando o dono desativa o profissional: um espera o outro, sem travar os dois
temp=$(mktemp); copiar web w10; { echo "begin; insert into public.booking_attempts (company_id, ip_hash) values ('e0000000-0000-4000-8000-000000000002', 'x'); select pg_sleep(1.5);"; echo "$(web b 11988880002 "$outro"); commit;"; } | sql w10 >"$temp" 2>&1 & um=$!
sleep 0.7; echo "$desligar" | sql w10 >/dev/null || { echo "ERRO: w10: app recebeu erro ao desativar"; exit 1; }; wait "$um"
exige w10 "$(cat "$temp"; rm "$temp")" employee_unavailable 0/0 "desativar durante uma marcação: ninguém trava"
echo "   Exclusão da conta ao mesmo tempo que uma marcação"
dono="set request.jwt.claim.sub = 'e0000000-0000-4000-8000-000000000001'"
excluir="$dono; select public.request_account_deletion()"
exige c1 "$(disputa c1 "$(web a 11988880001 "$outro")" "$excluir")" "-" 0/0 "página primeiro: a marcação é cancelada"
exige c2 "$(disputa c2 "$excluir" "$(web b 11988880002 "$outro")")" not_found 0/0 "exclusão primeiro: a página recusa"
exige c3 "$(disputa c3 "$app" "$excluir")" "-" 0/0 "app primeiro: a marcação é cancelada"
exige c4 "$(disputa c4 "$excluir" "$dono; set role authenticated; $app")" "row-level security" 0/0 "exclusão primeiro: o app recusa"
desfazer="update public.appointments set status = 'confirmed'"
copiar web feito; echo "$app" | sql feito >/dev/null; echo "update public.appointments set status = 'completed'" | sql feito
copiar feito c5; echo "begin; $desfazer; select pg_sleep(1.5); commit;" | sql c5 >/dev/null & um=$!
sleep 0.7; echo "$excluir" | sql c5 >/dev/null; wait "$um"
exige c5 "-" "-" 0/0 "conclusão desfeita no instante: também é cancelada"
web a 11988880001 "$outro" | sql web >/dev/null
exige w7 "$(disputa w7 "select public.page_cancel(rpad('a', 43, 'x'))" "select public.cancel_appointments(company_id, array[id], array[updated_at]) from public.appointments")" "agendamento mudou" 0/0 "cliente cancela com o app aberto: app recarrega"

fi

if parte pagina; then
echo "5. Página: regras quebradas de propósito"
# trecho do erro esperado | função | texto original | texto quebrado
while IFS='|' read -r motivo funcao de para; do
  [ -n "$funcao" ] || continue
  p=$((p + 1)); copiar postgres "p$p"
  { echo "do \$q\$ declare d text; begin select pg_get_functiondef(oid) into d from pg_proc where proname = '$funcao';"
    echo "if position(\$t\$$de\$t\$ in d) = 0 then raise exception 'trecho não existe'; end if; execute replace(d, \$t\$$de\$t\$, \$t\$$para\$t\$); end \$q\$;"; } | sql "p$p"
  if saida=$(pagina "p$p"); then echo "ERRO, não acusou: $motivo"; exit 1; fi
  echo "$saida" | grep -qF "FALHOU: $motivo" || { echo "ERRO, acusou por outro motivo: $motivo"; echo "$saida"; exit 1; }
  echo "  $motivo"
done <<'Q'
horários iguais aos do app: D|page_day_hours|v_break[1] <= v_start|false
horários iguais aos do app: A|page_free_starts|, 'completed')|)
horários iguais aos do app: E|page_free_starts|p_date between b.start_date and b.end_date|false
oferece de 30 em 30|page_free_starts|% 30 = 0|% 15 = 0
antecedência hoje|page_free_starts|>= v_earliest|is not null
depois da agenda aberta|page_free_starts|not between 0 and v_company.booking_window_days|< 0
página abre|page_company|lower(btrim(p_slug))|p_slug
página sem dados privados|page_company|'image_url', e.avatar_url|'image_url', e.phone
preço escondido não sai|page_company|case when v_company.booking_show_prices then v.price end|v.price
nomes escondidos não saem|page_company|case when v_company.booking_choose_employee|case when true
página desligada|page_book|v_company.booking_page_enabled is not true|false
serviços visíveis|page_company|s.duration_minutes > 0|true
reenvio devolve o original|page_book|if v_saved.id is not null then|if v_saved.id is not null and v_company.booking_page_enabled then
código de outra empresa|page_book|v_saved.company_id <> v_company.id|false
horário fora da grade|page_book|and exists (select 1 from public.page_free_starts|or exists (select 1 from public.page_free_starts
confirmação sem dados pessoais|page_describe|'name', i.name, 'minutes'|'name', (select k.name from public.clients k where k.id = a.client_id), 'minutes'
usa o cadastro e só completa|page_book|email = coalesce(nullif(btrim(email), ''), v_email)|email = email
não troca e-mail|page_book|email = coalesce(nullif(btrim(email), ''), v_email)|email = coalesce(v_email, email)
preço trocado|page_book|round(p_price, 2) is distinct from v_price|false
serviços visíveis|page_able_employees|e.all_services or not exists|true or not exists
escolha desligada|page_book|and v_company.booking_choose_employee)|)
campos com problema|page_book|<> all(v_company.booking_payment_methods)|= ''
cliente fixo marca pela página|page_book|and a.source = 'link' and a.status|and a.status
quarto pelo telefone|page_book|>= 3|>= 4
cliente ocupado responde igual|page_book|or exists (select 1 from public.appointments a|or false and exists (select 1 from public.appointments a
telefone não revela a agenda|page_book|'reason', 'slot_taken'); end if;|'reason', case when exists (select 1 from public.appointments a join public.clients k on k.id = a.client_id where k.phone = v_phone and a.appointment_date = p_date and a.start_time = p_start) then 'limit' else 'slot_taken' end); end if;
não troca nascimento|page_book|birth_date = coalesce(nullif(btrim(birth_date), ''), v_birth)|birth_date = coalesce(v_birth, birth_date)
passados não contam|page_book|and a.appointment_date + a.start_time > public.page_now()|
serviço repetido conta|page_slots|array_agg(distinct s)|array_agg(s)
serviço repetido marca|page_book|array_agg(distinct s)|array_agg(s)
reenvio vale com o limite por empresa|page_book|if v_saved.id is not null then|if v_saved.id is not null and (select count(*) from public.appointments where source = 'link') < 60 then
limite da empresa termina|page_book|and source = 'link' and created_at > now() - interval '1 hour'|and source = 'link'
x-forwarded-for inventado|page_ip_hash|->> 'cf-connecting-ip'|->> case when current_setting('request.headers', true) like '%x-forw%' then 'x-forwarded-for' else 'cf-connecting-ip' end
IPv6 conta|page_ip_hash|family(v_ip) = 6|false
falta não cancela|page_describe|a.status in ('pending', 'confirmed') and x.starts_at > public.page_now() then 'active'|a.status in ('pending', 'confirmed', 'no_show') and x.starts_at > public.page_now() then 'active'
limite por conexão|page_book|>= 20|>= 30
limite por empresa|page_book|>= 60|>= 90
menos atendimentos, todos livres|page_book|), e.created_at, e.id)|) desc, e.created_at, e.id)
fora do prazo|page_describe|and public.page_now() <= x.cancel_until|
cancela no limite|page_describe|public.page_now() <= x.cancel_until|public.page_now() < x.cancel_until
desfazer limpa|clear_link_cancellation|new.link_canceled_at := null;|
Q
fi

if parte conta; then
echo "6. Conta: regras quebradas de propósito"
while IFS='|' read -r motivo quebra; do
  [ -n "$quebra" ] || continue
  c=$((c + 1)); copiar postgres "k$c"; echo "$quebra" | sql "k$c"
  if saida=$(conta "k$c"); then echo "ERRO, não acusou: $motivo"; exit 1; fi
  echo "$saida" | grep -qF "FALHOU: $motivo" || { echo "ERRO, acusou por outro motivo: $motivo"; echo "$saida"; exit 1; }
  echo "  $motivo"
done <<'Q'
visitante usa account_purge_date|grant execute on function public.account_purge_date() to anon;
dono grava exclusão direto|grant insert on public.account_deletions to authenticated; create policy q on public.account_deletions for insert to authenticated with check (true);
dono faz a limpeza|grant execute on function public.claim_account_purges(integer) to authenticated;
prazo de 30 dias|alter table public.account_deletions alter purge_at set default now();
repetir não muda a data|do $q$ begin execute replace(pg_get_functiondef('public.request_account_deletion()'::regprocedure), 'if v_purge is not null then return v_purge; end if;', 'delete from public.account_deletions where user_id = v_user;'); end $q$;
cancela só os futuros|do $q$ begin execute replace(pg_get_functiondef('public.request_account_deletion()'::regprocedure), '> public.page_now()', 'is not null'); end $q$;
página some|do $q$ begin execute replace(pg_get_functiondef('public.request_account_deletion()'::regprocedure), 'set booking_page_enabled = false', 'set booking_page_enabled = true'); end $q$;
altera companies|drop policy "Conta em exclusão não altera" on public.companies;
apaga services|drop policy "Conta em exclusão não apaga" on public.services;
cria cliente|drop policy "Conta em exclusão não cria" on public.clients;
envia imagem|drop policy "Conta em exclusão não cria" on storage.objects;
outra conta cancelou a exclusão|do $q$ begin execute replace(pg_get_functiondef('public.cancel_account_deletion()'::regprocedure), 'user_id = v_user and purging_at is null', 'purging_at is null'); end $q$;
desistir devolve a página|do $q$ begin execute replace(pg_get_functiondef('public.cancel_account_deletion()'::regprocedure), 'booking_page_enabled = v_enabled', 'booking_page_enabled = false'); end $q$;
página desligada continua|do $q$ begin execute replace(pg_get_functiondef('public.cancel_account_deletion()'::regprocedure), 'booking_page_enabled = v_enabled', 'booking_page_enabled = true'); end $q$;
dono lê a tabela|grant select on public.account_deletions to authenticated; create policy x on public.account_deletions for select to authenticated using (true)
trava UPDATE em objects|drop policy "Conta em exclusão não altera" on storage.objects
trava DELETE em objects|drop policy "Conta em exclusão não apaga" on storage.objects
trava INSERT em employees|drop policy "Conta em exclusão não cria" on public.employees
trava INSERT em appointment_services|drop policy "Conta em exclusão não cria" on public.appointment_services
antes do prazo não limpa|do $q$ begin execute replace(pg_get_functiondef('public.claim_account_purges(integer)'::regprocedure), 'v.purge_at <= now()', 'true'); end $q$;
reservada não repete|do $q$ begin execute replace(pg_get_functiondef('public.claim_account_purges(integer)'::regprocedure), 'v.purging_at is null or', 'true or'); end $q$;
desistir durante a limpeza|do $q$ begin execute replace(pg_get_functiondef('public.cancel_account_deletion()'::regprocedure), 'and purging_at is null', ''); end $q$;
sobrou em clients|alter table public.clients drop constraint clients_company_id_fkey;
Q
fi

echo "TUDO CERTO: $((n + p + c)) quebras acusadas"
