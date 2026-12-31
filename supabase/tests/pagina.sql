-- Página de agendamento, só no banco local: o relógio é trocado por um fixo. Tudo é desfeito no fim (rollback).
-- Recebe :casos com o conteúdo de horarios.json, os mesmos casos testados no app.
begin;
set local client_min_messages = warning;
create or replace function public.page_now() returns timestamp language sql stable set search_path = '' as
  $$ select current_setting('teste.agora')::timestamp $$;
select set_config('teste.agora', '2030-01-07 14:20', true), set_config('teste.casos', :'casos', true),
  set_config('request.headers', '{"cf-connecting-ip": "10.0.0.1"}', true) \g /dev/null

create function pg_temp.confere(titulo text, certo boolean) returns void language plpgsql as $$
begin if certo is not true then raise exception 'FALHOU: %', titulo; end if; end $$;
-- Chama como visitante
create function pg_temp.visita(comando text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  execute 'set local role anon'; execute 'select ' || comando into r; execute 'reset role';
  return r;
end $$;
create function pg_temp.codigo(n text) returns text language sql as $$ select rpad(n || '_', 43, 'x') $$;
-- Conexão nova a cada envio, para o limite por conexão não atrapalhar os outros testes
create sequence pg_temp.conexao;
create function pg_temp.marcar(codigo text, mudancas jsonb default '{}', slug text default 'navalha') returns jsonb language plpgsql as $$
declare d jsonb := jsonb_build_object('servicos', '["c0000000-0000-4000-8000-000000000001"]'::jsonb, 'profissional', 'e0000000-0000-4000-8000-000000000001',
  'data', '2030-01-08', 'hora', '10:00', 'nome', 'Ana Lima', 'telefone', '(11) 95555-0142', 'pagamento', 'pix', 'preco', 48, 'minutos', 30) || mudancas;
begin
  if current_setting('teste.conexao', true) is distinct from 'fixa' then
    perform set_config('request.headers', format('{"cf-connecting-ip": "10.1.0.%s"}', nextval('pg_temp.conexao')), true);
  end if;
  return pg_temp.visita(format('public.page_book(%L, %L, %L::uuid[], %L, %L, %L, %L, %L, %L, %L, %L, %L, %L, %L, %L)', slug, pg_temp.codigo(codigo),
    translate(d ->> 'servicos', '[]', '{}'), d ->> 'profissional', d ->> 'data', d ->> 'hora', d ->> 'nome', d ->> 'telefone', d ->> 'email', d ->> 'nascimento',
    d ->> 'nota', d ->> 'resposta', d ->> 'pagamento', d ->> 'preco', d ->> 'minutos'));
end $$;
create function pg_temp.horas(servicos text, profissional text, dia text default '2030-01-08') returns jsonb language sql as $$
  select coalesce(pg_temp.visita(format('public.page_slots(''navalha'', %L, %L, %L, 1)', servicos, profissional, dia)) -> 'days' -> 0 -> 'times', '[]') $$;

insert into auth.users (id, email) values ('90000000-0000-4000-8000-000000000001', 'login-secreto@teste.local'), ('90000000-0000-4000-8000-000000000002', 'outra@teste.local');
insert into public.companies (id, owner_id, company_name, slug, segment, team_size, service_type, first_name, last_name, contact_phone, booking_page_enabled, operating_hours)
select id::uuid, dono::uuid, nome, slug, 'x', 'solo', 'fixed', 'DonoSecreto', 'Silva', '1133334444', true, (
  select jsonb_object_agg(d, '{"active":true,"startHours":9,"startMinutes":0,"endHours":18,"endMinutes":0,"break":{"startHours":12,"startMinutes":0,"endHours":13,"endMinutes":0}}'::jsonb)
  from unnest(array['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']) d)
from (values ('d0000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000001', 'Navalha', 'navalha'),
  ('d0000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000002', 'Outra', 'outra')) v(id, dono, nome, slug);
insert into public.service_categories (id, company_id, name) values ('ca000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Cabelo');
insert into public.services (id, company_id, category_id, name, price, duration_minutes, active) values
  ('c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'ca000000-0000-4000-8000-000000000001', 'Corte', 48, 30, true),
  ('c0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', null, 'Barba', 38, 30, true),
  ('c0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001', null, 'Coloração', 150, 90, true),
  ('c0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000001', null, 'Inativo', 10, 30, false),
  ('c0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000001', null, 'SemDuracao', 10, 0, true),
  ('c0000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000001', null, 'NinguemFaz', 10, 30, true),
  ('c0000000-0000-4000-8000-000000000009', 'd0000000-0000-4000-8000-000000000002', null, 'DaOutra', 10, 30, true);
insert into public.employees (id, company_id, name, phone, all_services, active, created_at) values
  ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Bruno', '11900000001', false, true, '2029-01-01'),
  ('e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'Janaina', '11900000002', false, true, '2029-01-02'),
  ('e0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001', 'Caio', '11900000003', false, true, '2029-01-03'),
  ('e0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000001', 'Desligado', '11900000004', true, false, '2029-01-04');
update public.employees set active = false where is_owner and company_id = 'd0000000-0000-4000-8000-000000000001';
insert into public.employee_services (employee_id, service_id, company_id)
select ('e0000000-0000-4000-8000-00000000000' || e)::uuid, ('c0000000-0000-4000-8000-00000000000' || s)::uuid, 'd0000000-0000-4000-8000-000000000001'
from (values (1, 1), (1, 2), (1, 4), (1, 5), (2, 1), (2, 3), (3, 1), (3, 2)) v(e, s);
insert into public.clients (id, company_id, name, phone, notes, email) values
  ('ab000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'ClienteSecreto', '11977770001', 'NotaSecreta', null),
  ('ab000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'Fixo', '11977770002', null, 'fixo@teste.local');
insert into public.clients (id, company_id, name, phone, active) values
  ('ab000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001', 'Excluido', '11977770003', false);
savepoint pronto;

-- DB-06: os mesmos casos do app
do $$
declare caso jsonb; item jsonb; livres jsonb;
begin
  perform set_config('teste.agora', '2030-01-07 00:00', true);
  for caso in select * from jsonb_array_elements(current_setting('teste.casos')::jsonb -> 'cases') loop
    delete from public.appointments; delete from public.schedule_blocks;
    update public.companies set operating_hours = caso -> 'company' where slug = 'navalha';
    update public.employees set working_hours = caso -> 'employee' where id = 'e0000000-0000-4000-8000-000000000001';
    for item in select * from jsonb_array_elements(caso -> 'appointments') loop
      insert into public.appointments (company_id, client_id, employee_id, appointment_date, start_time, end_time, status)
      values ('d0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', '2030-01-08',
        (item ->> 'start')::time, (item ->> 'end')::time, item ->> 'status');
    end loop;
    insert into public.schedule_blocks (company_id, start_date, end_date, start_time, end_time)
    select 'd0000000-0000-4000-8000-000000000001', '2030-01-08', '2030-01-08', (b ->> 'start')::time, (b ->> 'end')::time from jsonb_array_elements(caso -> 'blocks') b;
    select coalesce(jsonb_agg(to_char(make_interval(mins => minute), 'HH24:MI') order by minute), '[]') into livres
    from public.page_free_starts('e0000000-0000-4000-8000-000000000001', '2030-01-08', (caso ->> 'minutes')::integer);
    perform pg_temp.confere('horários iguais aos do app: ' || (caso ->> 'name') || ' ' || livres, livres = caso -> 'expected');
  end loop;
end $$;
rollback to pronto;

-- DB-01, DB-27: nada além das cinco funções
do $$
declare f text;
begin
  perform pg_temp.confere('só as cinco funções são do visitante', (
    select array_agg(p.proname::text order by p.proname) = array['page_book', 'page_booking', 'page_cancel', 'page_company', 'page_slots']
    from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'page\_%' or p.proname = 'clear_link_cancellation')
      and has_function_privilege('anon', p.oid, 'execute')));
  perform pg_temp.confere('conta logada não usa as auxiliares', not exists (
    select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'page\_%' and has_function_privilege('authenticated', p.oid, 'execute')));
  perform pg_temp.confere('visitante não lê tentativas', not has_table_privilege('anon', 'public.booking_attempts', 'select,insert,update,delete')
    and not has_table_privilege('authenticated', 'public.booking_attempts', 'select,insert,update,delete'));
end $$;

-- DB-02, DB-03, DB-04, DB-22: o que a página mostra
do $$
declare r jsonb;
begin
  r := pg_temp.visita('public.page_company('' NAVALHA '')');
  perform pg_temp.confere('página abre', (r ->> 'ok')::boolean and r ->> 'today' = '2030-01-07' and r -> 'company' ->> 'phone' = '1133334444');
  perform pg_temp.confere('serviços visíveis', (select jsonb_agg(s ->> 'name') from jsonb_array_elements(r -> 'services') s) = '["Corte", "Barba", "Coloração"]');
  perform pg_temp.confere('categoria', r -> 'services' -> 0 ->> 'category' = 'Cabelo' and r -> 'services' -> 1 ->> 'category' is null);
  perform pg_temp.confere('profissionais ativos', (select jsonb_agg(e ->> 'name') from jsonb_array_elements(r -> 'employees') e) = '["Bruno", "Janaina", "Caio"]');
  perform pg_temp.confere('o que cada um faz', r -> 'employees' -> 1 -> 'services' = '["c0000000-0000-4000-8000-000000000001", "c0000000-0000-4000-8000-000000000003"]');
  perform pg_temp.confere('página sem dados privados', r::text !~* 'secret|1190000000|working|login|Desligado|owner');
  perform pg_temp.confere('endereço errado', pg_temp.visita('public.page_company(''nao-existe'')') = '{"ok": false, "reason": "not_found"}');
  update public.companies set booking_show_prices = false, booking_choose_employee = false where slug = 'navalha';
  r := pg_temp.visita('public.page_company(''navalha'')');
  perform pg_temp.confere('preço escondido não sai', r::text !~ '48|38|150');
  perform pg_temp.confere('nomes escondidos não saem', r::text !~ 'Bruno|Janaina|Caio|e0000000' and jsonb_array_length(r -> 'employees') = 3);
  update public.companies set booking_page_enabled = false where slug = 'navalha';
  perform pg_temp.confere('página desligada', pg_temp.visita('public.page_company(''navalha'')') = '{"ok": false, "reason": "not_found"}'
    and pg_temp.visita('public.page_slots(''navalha'', ''{c0000000-0000-4000-8000-000000000001}'', null, ''2030-01-08'', 1)') = '{"ok": false, "reason": "not_found"}'
    and pg_temp.marcar('off') = '{"ok": false, "reason": "not_found"}' and pg_temp.marcar('off', '{}', 'nao-existe') = '{"ok": false, "reason": "not_found"}');
end $$;
rollback to pronto;

-- DB-05, DB-19, DB-23, DB-32: horários oferecidos
do $$
declare corte text := '{c0000000-0000-4000-8000-000000000001}'; dupla text := '{c0000000-0000-4000-8000-000000000001,c0000000-0000-4000-8000-000000000002}';
  bruno text := 'e0000000-0000-4000-8000-000000000001'; r jsonb; n integer; e text;
begin
  insert into public.appointments (company_id, client_id, employee_id, appointment_date, start_time, end_time)
  values ('d0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', bruno::uuid, '2030-01-08', '10:00', '10:30');
  perform pg_temp.confere('oferece de 30 em 30 e o primeiro livre', pg_temp.horas(dupla, bruno)
    = '["09:00", "10:30", "11:00", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00"]');
  update public.appointments set start_time = '10:15', end_time = '10:45';
  perform pg_temp.confere('oferece 10:45 logo depois', pg_temp.horas(corte, bruno) @> '["09:30", "10:45", "11:00"]' and not pg_temp.horas(corte, bruno) ?| array['10:00', '10:15', '10:30']);
  perform pg_temp.confere('serviço repetido conta uma vez', pg_temp.horas('{c0000000-0000-4000-8000-000000000001,c0000000-0000-4000-8000-000000000001}', bruno) = pg_temp.horas(corte, bruno));
  perform pg_temp.confere('data absurda', pg_temp.horas(corte, null, 'infinity') = '[]' and pg_temp.horas(corte, null, '5874897-12-31') = '[]' and pg_temp.horas(corte, null, '4000-01-01 BC') = '[]');
  perform pg_temp.confere('ocupado só para quem atende', pg_temp.horas(corte, null) ?& array['10:00', '10:30'] and not pg_temp.horas(corte, bruno) ? '10:30');
  -- Três aptos: some só quando o último fica ocupado
  foreach e in array array['2', '3'] loop
    perform pg_temp.confere('ainda há profissional livre', pg_temp.horas(corte, null) ? '10:30');
    insert into public.appointments (company_id, client_id, employee_id, appointment_date, start_time, end_time)
    values ('d0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', ('e0000000-0000-4000-8000-00000000000' || e)::uuid, '2030-01-08', '10:15', '10:45');
  end loop;
  perform pg_temp.confere('todos ocupados', not pg_temp.horas(corte, null) ? '10:30');
  delete from public.appointments;

  perform pg_temp.confere('antecedência hoje', pg_temp.horas(dupla, bruno, '2030-01-07') = '["15:30", "16:00", "16:30", "17:00"]');
  update public.companies set booking_min_notice_minutes = 1440;
  perform pg_temp.confere('antecedência de um dia', pg_temp.horas(dupla, bruno) -> 0 = '"14:30"' and pg_temp.horas(dupla, bruno, '2030-01-07') = '[]');
  update public.companies set booking_min_notice_minutes = 0, booking_window_days = 2;
  r := pg_temp.visita(format('public.page_slots(''navalha'', %L, null, ''2030-01-01'', 31)', corte));
  perform pg_temp.confere('agenda aberta e passado', (select jsonb_agg(d ->> 'date') from jsonb_array_elements(r -> 'days') d) = '["2030-01-07", "2030-01-08", "2030-01-09"]');
  perform pg_temp.confere('horários sem dizer quem', r::text !~ 'e0000000|Bruno');
  update public.companies set booking_window_days = 60;
  perform pg_temp.confere('domingo fechado', pg_temp.horas(corte, null, '2030-01-13') = '[]');
  insert into public.schedule_blocks (company_id, employee_id, start_date, end_date) values ('d0000000-0000-4000-8000-000000000001', bruno::uuid, '2030-01-07', '2030-01-09');
  perform pg_temp.confere('folga só do profissional', pg_temp.horas(corte, bruno) = '[]' and jsonb_array_length(pg_temp.horas(corte, null)) > 0);
  insert into public.schedule_blocks (company_id, start_date, end_date) values ('d0000000-0000-4000-8000-000000000001', '2030-01-08', '2030-01-08');
  perform pg_temp.confere('folga da empresa', pg_temp.horas(corte, null) = '[]');
  delete from public.schedule_blocks;
  foreach r in array array['null', '"x"', '{"terca": 1}', '{"terca": {"active": true, "startHours": 9.5, "startMinutes": 0, "endHours": 18, "endMinutes": 0}}', '[]']::jsonb[] loop
    update public.companies set operating_hours = r where slug = 'navalha';
    perform pg_temp.confere('horário inválido fecha o dia', pg_temp.horas(corte, null) = '[]');
  end loop;

  for r in select * from jsonb_array_elements('[["{c0000000-0000-4000-8000-000000000004}", null, 1, "service_unavailable"], ["{c0000000-0000-4000-8000-000000000005}", null, 1, "service_unavailable"],
    ["{c0000000-0000-4000-8000-000000000009}", null, 1, "service_unavailable"], ["{c0000000-0000-4000-8000-000000000001,NULL}", null, 1, "service_unavailable"],
    ["{c0000000-0000-4000-8000-000000000006}", null, 1, "employee_unavailable"], ["{c0000000-0000-4000-8000-000000000003}", "e0000000-0000-4000-8000-000000000001", 1, "employee_unavailable"],
    ["{c0000000-0000-4000-8000-000000000001}", "e0000000-0000-4000-8000-000000000004", 1, "employee_unavailable"], ["{}", null, 1, "invalid"],
    ["{c0000000-0000-4000-8000-000000000001}", null, 32, "invalid"], ["{c0000000-0000-4000-8000-000000000001}", null, 0, "invalid"]]') loop
    perform pg_temp.confere('consulta recusada: ' || r::text, pg_temp.visita(format('public.page_slots(''navalha'', %L, %L, ''2030-01-08'', %L)', r ->> 0, r ->> 1, r ->> 2)) ->> 'reason' = r ->> 3);
  end loop;
end $$;
rollback to pronto;

-- DB-08, DB-12, DB-13, DB-16, DB-25, DB-28: marcar
do $$
declare r jsonb; a public.appointments; c public.clients; antes integer;
begin
  update public.companies set booking_birth_field = 'optional';
  r := pg_temp.marcar('um', '{"nota": "  sem\n máquina ", "email": "Ana@Teste.com", "nascimento": "01/02/1990"}');
  perform pg_temp.confere('marca ' || r::text, (r ->> 'ok')::boolean and not (r ->> 'already')::boolean and r -> 'booking' ->> 'status' = 'active');
  select * into a from public.appointments where manage_hash = encode(sha256(pg_temp.codigo('um')::bytea), 'hex');
  perform pg_temp.confere('dados gravados', a.status = 'confirmed' and a.source = 'link' and a.total_price = 48 and a.original_price = 48 and a.end_time = '10:30'
    and a.expected_payment_method = 'pix' and a.payment_method is null and a.client_notes = 'sem máquina' and a.notes is null and a.client_name_given is null);
  perform pg_temp.confere('código não é guardado', a::text not like '%um\_xxx%');
  select * into c from public.clients where id = a.client_id;
  perform pg_temp.confere('cliente novo', c.name = 'Ana Lima' and c.phone = '11955550142' and c.email = 'Ana@Teste.com' and c.birth_date = '01/02/1990');
  perform pg_temp.confere('confirmação sem dados pessoais', r::text !~* 'ana|95555|máquina|secret');
  -- Repetir o envio devolve o original, com qualquer situação
  update public.companies set booking_page_enabled = false;
  r := pg_temp.marcar('um', '{"hora": "15:00", "nome": ""}');
  perform pg_temp.confere('reenvio devolve o original', (r ->> 'already')::boolean and r -> 'booking' ->> 'start' = '10:00' and (select count(*) from public.appointments) = 1);
  update public.companies set booking_page_enabled = true;
  perform pg_temp.confere('código de outra empresa', pg_temp.marcar('um', '{}', 'outra') ->> 'reason' = 'invalid');
  perform pg_temp.confere('código fora do formato', pg_temp.visita('public.page_book(''navalha'', ''curto'', null, null, null, null, null, null, null, null, null, null, null, null, null)') ->> 'reason' = 'invalid');

  perform pg_temp.confere('horário tomado', pg_temp.marcar('dois', '{"telefone": "11955550143"}') ->> 'reason' = 'slot_taken');
  perform pg_temp.confere('recusa não cria cliente', not exists (select 1 from public.clients where phone = '11955550143'));
  perform pg_temp.confere('horário fora da grade', pg_temp.marcar('dois', '{"telefone": "11955550143", "hora": "14:07"}') ->> 'reason' = 'slot_taken'
    and pg_temp.marcar('dois', '{"telefone": "11955550143", "hora": "14:00:30"}') ->> 'reason' = 'slot_taken' and pg_temp.marcar('dois', '{"telefone": "11955550143", "hora": null}') ->> 'reason' = 'slot_taken'
    and pg_temp.marcar('dois', '{"telefone": "11955550143", "data": null}') ->> 'reason' = 'slot_taken' and pg_temp.marcar('dois', '{"telefone": "11955550143", "data": "infinity"}') ->> 'reason' = 'slot_taken');
  perform pg_temp.confere('intervalo, passado e antecedência', pg_temp.marcar('dois', '{"hora": "12:00"}') ->> 'reason' = 'slot_taken'
    and pg_temp.marcar('dois', '{"data": "2030-01-05"}') ->> 'reason' = 'slot_taken' and pg_temp.marcar('dois', '{"data": "2030-01-07", "hora": "15:00"}') ->> 'reason' = 'slot_taken');
  perform pg_temp.confere('depois da agenda aberta', pg_temp.marcar('dois', '{"telefone": "11955550143", "data": "2030-03-09"}') ->> 'reason' = 'slot_taken');
  perform pg_temp.confere('serviço repetido marca uma vez', (pg_temp.marcar('rep', '{"telefone": "11955550149", "hora": "17:00", "servicos": ["c0000000-0000-4000-8000-000000000001", "c0000000-0000-4000-8000-000000000001"]}') ->> 'ok')::boolean);
  -- 14:15 não aparece na página, mas está livre
  r := pg_temp.marcar('dois', '{"telefone": "+55 (11) 95555-0143", "hora": "14:15"}');
  perform pg_temp.confere('período livre vale sem o botão', (r ->> 'ok')::boolean and exists (select 1 from public.clients where phone = '11955550143'));

  -- Cadastro existente
  r := pg_temp.marcar('tres', '{"telefone": "11977770001", "nome": "Outro Nome", "hora": "15:00", "email": "novo@teste.com", "nascimento": "05/05/2000"}');
  perform pg_temp.confere('não revela o cadastro', (r ->> 'ok')::boolean and r::text !~* 'secret|outro');
  select * into a from public.appointments where client_id = 'ab000000-0000-4000-8000-000000000001';
  select * into c from public.clients where id = a.client_id;
  perform pg_temp.confere('usa o cadastro e só completa o vazio', a.client_name_given = 'Outro Nome' and c.name = 'ClienteSecreto' and c.email = 'novo@teste.com' and c.birth_date = '05/05/2000');
  perform pg_temp.marcar('quatro', '{"telefone": "11977770002", "nome": "fixo", "hora": "15:30", "email": "troca@teste.com", "nascimento": "05/05/2000"}');
  select * into c from public.clients where id = 'ab000000-0000-4000-8000-000000000002';
  perform pg_temp.confere('não troca e-mail', c.email = 'fixo@teste.local' and (select client_name_given is null from public.appointments where client_id = c.id));
  insert into public.clients (company_id, name, phone, birth_date) values (c.company_id, 'Com data', '11977770004', '01/01/1980');
  perform pg_temp.marcar('nasc', '{"telefone": "11977770004", "hora": "13:30", "email": "vazio@teste.com", "nascimento": "05/05/2000"}');
  perform pg_temp.confere('não troca nascimento', (select birth_date = '01/01/1980' and email = 'vazio@teste.com' from public.clients where phone = '11977770004'));
  perform pg_temp.marcar('cinco', '{"telefone": "11977770003", "hora": "16:00"}');
  perform pg_temp.confere('excluído vira cadastro novo', (select count(*) = 2 from public.clients where phone = '11977770003') and not (select active from public.clients where id = 'ab000000-0000-4000-8000-000000000003'));

  -- Preço, duração, serviço e profissional
  r := pg_temp.marcar('seis', '{"telefone": "11955550146", "hora": "16:30", "preco": 1}');
  perform pg_temp.confere('preço trocado', r ->> 'reason' = 'changed' and (r ->> 'price')::numeric = 48 and (r ->> 'minutes')::integer = 30);
  perform pg_temp.confere('duração trocada ou preço ausente', pg_temp.marcar('seis', '{"hora": "16:30", "minutos": 5}') ->> 'reason' = 'changed' and pg_temp.marcar('seis', '{"hora": "16:30", "preco": null}') ->> 'reason' = 'changed');
  perform pg_temp.confere('serviço de outra empresa', pg_temp.marcar('seis', '{"servicos": ["c0000000-0000-4000-8000-000000000009"]}') ->> 'reason' = 'service_unavailable');
  perform pg_temp.confere('serviço sem duração', pg_temp.marcar('seis', '{"servicos": ["c0000000-0000-4000-8000-000000000001", "c0000000-0000-4000-8000-000000000005"], "preco": 58}') ->> 'reason' = 'service_unavailable');
  perform pg_temp.confere('sem serviço', pg_temp.marcar('seis', '{"servicos": []}') ->> 'reason' = 'invalid');
  perform pg_temp.confere('profissional que não faz', pg_temp.marcar('seis', '{"servicos": ["c0000000-0000-4000-8000-000000000003"], "preco": 150, "minutos": 90, "telefone": "11955550146"}') ->> 'reason' = 'employee_unavailable');
  perform pg_temp.confere('profissional desativado', pg_temp.marcar('seis', '{"profissional": "e0000000-0000-4000-8000-000000000004", "telefone": "11955550146"}') ->> 'reason' = 'employee_unavailable');
  update public.companies set booking_show_prices = false, booking_choose_employee = false;
  perform pg_temp.confere('escolha desligada', pg_temp.marcar('seis', '{"hora": "16:30", "telefone": "11955550146"}') ->> 'reason' = 'employee_unavailable');
  r := pg_temp.marcar('seis', '{"hora": "16:30", "telefone": "11955550146", "preco": 1, "minutos": 31, "profissional": null}');
  perform pg_temp.confere('mudança sem mostrar preço', r ->> 'reason' = 'changed' and r ->> 'price' is null);
  r := pg_temp.marcar('seis', '{"hora": "16:30", "telefone": "11955550146", "preco": null, "profissional": null}');
  perform pg_temp.confere('confirmação sem preço nem nome', (r ->> 'ok')::boolean and r::text !~ '48|Bruno|Janaina|Caio' and (select total_price = 48 from public.appointments order by created_at desc, start_time desc limit 1));
end $$;
rollback to pronto;

-- DB-15, DB-18: campos e pagamento
do $$
declare caso jsonb; r jsonb;
begin
  update public.companies set booking_email_field = 'required', booking_birth_field = 'required', booking_notes_field = 'required', booking_question_field = 'required', booking_question = 'Alguma alergia?' where slug = 'navalha';
  r := pg_temp.marcar('c', '{"nome": " A ", "telefone": "0123", "pagamento": "debit"}');
  perform pg_temp.confere('campos com problema', r ->> 'reason' = 'fields' and r -> 'fields' = '["name", "phone", "email", "birth_date", "notes", "answer", "payment_method"]');
  for caso in select * from jsonb_array_elements('[{"email": "sem-arroba"}, {"email": "a@b"}, {"email": "a..b@c.com"}, {"nascimento": "31/02/2000"}, {"nascimento": "2000-01-01"}, {"nascimento": "08/01/2030"}, {"nascimento": "01/01/1899"},
    {"nome": "\u200b\u200b"}, {"nome": "\u200d\u200d"}, {"nome": "\u00ad\u3164\u00a0"}, {"nome": "12"}, {"telefone": "119555501"}, {"telefone": "1095555014"}, {"pagamento": null}]') loop
    r := pg_temp.marcar('c', '{"email": "a@b.com", "nascimento": "07/01/2030", "nota": "x", "resposta": "não"}'::jsonb || caso);
    perform pg_temp.confere('campo inválido ' || caso::text || r::text, r ->> 'reason' = 'fields' and jsonb_array_length(r -> 'fields') = 1);
  end loop;
  perform pg_temp.confere('textos longos', pg_temp.marcar('c', jsonb_build_object('email', 'a@b.com', 'nascimento', '07/01/2030', 'nota', repeat('x', 301), 'resposta', repeat('x', 201), 'nome', repeat('x', 81))) -> 'fields' = '["name", "notes", "answer"]');
  r := pg_temp.marcar('c', '{"email": "a@b.com", "nascimento": "07/01/2030", "nota": "x", "resposta": "não"}');
  perform pg_temp.confere('campos certos', (r ->> 'ok')::boolean and (select client_question = 'Alguma alergia?' and client_answer = 'não' from public.appointments));
  delete from public.appointments; delete from public.clients where phone = '11955550142';
  update public.companies set booking_email_field = 'off', booking_birth_field = 'off', booking_notes_field = 'off', booking_question_field = 'off', booking_payment_methods = '{}' where slug = 'navalha';
  r := pg_temp.marcar('d', '{"email": "lixo", "nascimento": "lixo", "nota": "lixo", "resposta": "lixo", "pagamento": "lixo"}');
  perform pg_temp.confere('campo desligado é ignorado', (r ->> 'ok')::boolean and not exists (select 1 from public.appointments a join public.clients c on c.id = a.client_id where concat(a.client_notes, a.client_answer, a.client_question, a.expected_payment_method, c.email, c.birth_date) <> ''));
  begin
    update public.companies set booking_question_field = 'optional', booking_question = ' ' where slug = 'navalha';
    raise exception 'FALHOU: pergunta vazia aceita';
  exception when check_violation then null; end;
end $$;
rollback to pronto;

-- DB-11, DB-20, DB-21, DB-26: limites
do $$
declare r jsonb; i integer; ocupado jsonb; bloco text;
begin
  -- Cliente fixo, marcado pelo dono, continua podendo usar a página
  for i in 9..14 loop
    insert into public.appointments (company_id, client_id, employee_id, appointment_date, start_time, end_time)
    values ('d0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000002', '2030-01-01'::date + i, '09:00', '09:30');
  end loop;
  for i in 1..3 loop
    r := pg_temp.marcar('l' || i, jsonb_build_object('telefone', '11977770002', 'hora', (12 + i) || ':00'));
    perform pg_temp.confere('cliente fixo marca pela página', (r ->> 'ok')::boolean);
  end loop;
  r := pg_temp.marcar('l4', '{"telefone": "11977770002", "hora": "16:00"}');
  perform pg_temp.confere('quarto pelo telefone', r = '{"ok": false, "reason": "limit"}');
  update public.appointments set status = 'canceled' where manage_hash = public.page_hash(pg_temp.codigo('l1'));
  -- Ocupado com outro profissional, marcado pelo dono
  ocupado := pg_temp.marcar('l5', '{"telefone": "11977770002", "hora": "09:00", "data": "2030-01-10"}');
  perform pg_temp.confere('cliente ocupado responde igual ao limite', ocupado = r);
  perform pg_temp.confere('cancelado libera o limite', (pg_temp.marcar('l5', '{"telefone": "11977770002", "hora": "09:30", "data": "2030-01-10"}') ->> 'ok')::boolean);

  -- Sem horário livre, um telefone conhecido responde igual a um desconhecido
  insert into public.appointments (company_id, client_id, employee_id, appointment_date, start_time, end_time, status) values
    ('d0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', '2030-01-04', '10:00', '10:30', 'completed'),
    ('d0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', '2030-01-09', '19:00', '19:30', 'confirmed');
  for ocupado in select * from jsonb_array_elements('[{"data": "2030-01-04"}, {"data": "2030-01-09", "hora": "19:00"}, {"data": "2030-01-09", "hora": "19:00", "profissional": "e0000000-0000-4000-8000-000000000099"}]') loop
    perform pg_temp.confere('telefone não revela a agenda', pg_temp.marcar('s', ocupado || '{"telefone": "11977770001"}') = pg_temp.marcar('s', ocupado || '{"telefone": "11900000000"}'));
  end loop;
  -- Os que já passaram não contam no limite
  insert into public.appointments (company_id, client_id, employee_id, appointment_date, start_time, end_time, source)
  select 'd0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', '2030-01-03', make_time(h, 0, 0), make_time(h, 30, 0), 'link' from generate_series(9, 11) h;
  perform pg_temp.confere('passados não contam', (pg_temp.marcar('pas', '{"telefone": "11977770001", "data": "2030-01-10", "hora": "15:00"}') ->> 'ok')::boolean);

  -- Conexão: as recusadas contam, e as barradas pelo limite não
  perform set_config('teste.conexao', 'fixa', true), set_config('request.headers', '{"cf-connecting-ip": "10.2.0.1"}', true);
  for i in 1..20 loop perform pg_temp.confere('ainda dentro do limite', pg_temp.marcar('x', '{"nome": ""}') ->> 'reason' = 'fields'); end loop;
  perform pg_temp.confere('limite por conexão', pg_temp.marcar('x') ->> 'reason' = 'limit' and pg_temp.marcar('x') ->> 'reason' = 'limit');
  perform pg_temp.confere('barrada não conta', (select count(*) = 20 from public.booking_attempts where ip_hash = public.page_hash('d0000000-0000-4000-8000-000000000001|10.2.0.1/32')));
  perform pg_temp.confere('reenvio vale com o limite por conexão', (pg_temp.marcar('l5') ->> 'already')::boolean);
  perform set_config('request.headers', '{"cf-connecting-ip": "10.2.0.1", "x-forwarded-for": "10.7.7.7"}', true);
  perform pg_temp.confere('x-forwarded-for inventado não escapa', pg_temp.marcar('x') ->> 'reason' = 'limit');
  perform set_config('request.headers', '{"cf-connecting-ip": "2001:db8:1:2::1"}', true);
  bloco := public.page_ip_hash('d0000000-0000-4000-8000-000000000001');
  perform set_config('request.headers', '{"cf-connecting-ip": "2001:db8:1:2:9::7"}', true);
  perform pg_temp.confere('IPv6 conta pelo bloco', bloco = public.page_ip_hash('d0000000-0000-4000-8000-000000000001'));
  perform set_config('request.headers', '{"cf-connecting-ip": "lixo"}', true);
  perform pg_temp.confere('conexão inválida não vira erro', pg_temp.marcar('x', '{"nome": ""}') ->> 'reason' = 'fields');
  perform set_config('request.headers', '{"cf-connecting-ip": "10.2.0.1"}', true);
  update public.booking_attempts set created_at = now() - interval '61 minutes';
  perform pg_temp.confere('limite termina em uma hora', (pg_temp.marcar('x', '{"telefone": "11966660001", "hora": "16:30"}') ->> 'ok')::boolean);
  update public.booking_attempts set created_at = now() - interval '25 hours';
  perform set_config('request.headers', '', true);
  perform pg_temp.confere('sem conexão informada também marca', (pg_temp.marcar('y', '{"telefone": "11966660002", "hora": "17:00"}') ->> 'ok')::boolean);
  perform pg_temp.confere('tentativas antigas apagadas', not exists (select 1 from public.booking_attempts));

  -- Empresa
  insert into public.appointments (company_id, client_id, employee_id, appointment_date, start_time, end_time, status, source)
  select 'd0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000003', '2030-02-01', '09:00', '09:30', 'canceled', 'link' from generate_series(1, 60);
  perform pg_temp.confere('limite por empresa', pg_temp.marcar('z', '{"telefone": "11966660003", "hora": "17:30"}') ->> 'reason' = 'limit');
  perform pg_temp.confere('reenvio vale com o limite por empresa', (pg_temp.marcar('l5') ->> 'already')::boolean);
  update public.appointments set created_at = now() - interval '61 minutes';
  perform pg_temp.confere('limite da empresa termina em uma hora', (pg_temp.marcar('z', '{"telefone": "11966660003", "hora": "17:30"}') ->> 'ok')::boolean);
end $$;
rollback to pronto;

-- DB-19, DB-32: sem preferência
do $$
declare quem text; i integer; esperado text[] := array['Bruno', 'Janaina', 'Caio'];
begin
  for i in 1..3 loop
    perform pg_temp.confere('sem preferência marca', (pg_temp.marcar('p' || i, jsonb_build_object('profissional', null, 'telefone', '1196666000' || i)) ->> 'ok')::boolean);
    select e.name into quem from public.appointments a join public.employees e on e.id = a.employee_id where a.manage_hash = public.page_hash(pg_temp.codigo('p' || i));
    perform pg_temp.confere('quem tem menos atendimentos: ' || quem, quem = esperado[i]);
  end loop;
  perform pg_temp.confere('ninguém livre', pg_temp.marcar('p4', '{"profissional": null, "telefone": "11966660004"}') ->> 'reason' = 'slot_taken');
  -- Bruno com menos atendimentos, mas ocupado: vai para outro livre
  delete from public.appointments where employee_id = 'e0000000-0000-4000-8000-000000000003';
  perform pg_temp.confere('vai para quem está livre', pg_temp.marcar('p5', '{"profissional": null, "telefone": "11966660005"}') -> 'booking' ->> 'employee' = 'Caio');
  perform pg_temp.confere('empate: cadastrado há mais tempo', pg_temp.marcar('p7', '{"profissional": null, "telefone": "11966660007", "hora": "16:00"}') -> 'booking' ->> 'employee' = 'Bruno');
  perform pg_temp.confere('menos atendimentos, todos livres', pg_temp.marcar('p8', '{"profissional": null, "telefone": "11966660008", "hora": "16:30"}') -> 'booking' ->> 'employee' = 'Janaina');
  perform pg_temp.confere('só quem faz tudo', pg_temp.marcar('p6', '{"profissional": null, "telefone": "11966660006", "hora": "14:00", "servicos": ["c0000000-0000-4000-8000-000000000003"], "preco": 150, "minutos": 90}') -> 'booking' ->> 'employee' = 'Janaina');
end $$;
rollback to pronto;

-- DB-09, DB-10, DB-14, DB-24, DB-30: ver e cancelar
do $$
declare r jsonb; ver text := format('public.page_booking(%L)', pg_temp.codigo('v')); cancelar text := format('public.page_cancel(%L)', pg_temp.codigo('v')); versao timestamptz; quando timestamptz;
begin
  perform pg_temp.marcar('v', '{"telefone": "11977770001", "nome": "Outro Nome"}');
  update public.appointments set notes = 'NotaSecreta';
  perform pg_temp.confere('código errado', pg_temp.visita('public.page_booking(''x'')') = '{"ok": false, "reason": "not_found"}' and pg_temp.visita('public.page_booking(null)') ->> 'reason' = 'not_found'
    and pg_temp.visita(format('public.page_booking(%L)', public.page_hash(pg_temp.codigo('v')))) ->> 'reason' = 'not_found' and pg_temp.visita('public.page_cancel(''x'')') ->> 'reason' = 'not_found');
  update public.companies set slug = 'novo-endereco', booking_page_enabled = false where slug = 'navalha';
  r := pg_temp.visita(ver);
  perform pg_temp.confere('vê com página desligada e endereço trocado', (r ->> 'ok')::boolean and r -> 'booking' ->> 'employee' = 'Bruno' and r -> 'booking' ->> 'cancel_until' = '2030-01-08T08:00:00' and (r -> 'booking' ->> 'can_cancel')::boolean);
  perform pg_temp.confere('ver não mostra dados do cliente', r::text !~* 'secret|outro nome|97777');
  -- Um segundo depois do limite não pode; no limite, pode
  perform set_config('teste.agora', '2030-01-08 08:00:01', true);
  r := pg_temp.visita(cancelar);
  perform pg_temp.confere('fora do prazo', r ->> 'reason' = 'too_late' and r -> 'booking' -> 'company' ->> 'phone' = '1133334444' and (select status = 'confirmed' from public.appointments));
  perform set_config('teste.agora', '2030-01-08 10:00:00', true);
  update public.companies set cancel_deadline_minutes = 0 where slug = 'novo-endereco';
  perform pg_temp.confere('já começou', pg_temp.visita(cancelar) ->> 'reason' = 'closed' and pg_temp.visita(ver) -> 'booking' ->> 'status' = 'past');
  perform set_config('teste.agora', '2030-01-08 09:59:59', true);
  perform pg_temp.confere('sem prazo vale até o início', (pg_temp.visita(ver) -> 'booking' ->> 'can_cancel')::boolean);
  update public.companies set cancel_deadline_minutes = 120 where slug = 'novo-endereco';
  perform set_config('teste.agora', '2030-01-08 08:00:00', true);
  select updated_at into versao from public.appointments;
  r := pg_temp.visita(cancelar);
  perform pg_temp.confere('cancela no limite', (r ->> 'ok')::boolean and r -> 'booking' ->> 'status' = 'canceled' and (select status = 'canceled' and link_canceled_at is not null and updated_at > versao from public.appointments));
  select updated_at into versao from public.appointments;
  perform pg_temp.confere('cancelar de novo não grava', (pg_temp.visita(cancelar) ->> 'ok')::boolean and (select updated_at = versao from public.appointments));
  update public.appointments set status = 'confirmed';
  perform pg_temp.confere('desfazer limpa o cancelamento do cliente', (select link_canceled_at is null from public.appointments));
  update public.appointments set status = 'canceled';
  perform pg_temp.confere('cancelado pelo dono não conta como do cliente', (pg_temp.visita(cancelar) ->> 'ok')::boolean and (select link_canceled_at is null from public.appointments));
  update public.appointments set status = 'no_show';
  perform pg_temp.confere('falta não cancela', pg_temp.visita(cancelar) ->> 'reason' = 'closed' and pg_temp.visita(ver) -> 'booking' ->> 'status' = 'past');
  update public.appointments set status = 'completed';
  perform pg_temp.confere('concluído não cancela', pg_temp.visita(cancelar) ->> 'reason' = 'closed');
end $$;

select 'PAGINA OK' as resultado;
rollback;
