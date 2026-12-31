-- Duas contas: uma não lê nem grava dados da outra. Tudo é desfeito no fim (rollback).
-- Serve para o banco local e para o Supabase usado como teste. Não rode em produção com clientes reais.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'conta-a@teste.local'),
  ('b0000000-0000-4000-8000-000000000001', 'conta-b@teste.local'),
  ('d0000000-0000-4000-8000-000000000001', 'conta-sem-empresa@teste.local');
insert into storage.buckets (id, name, public) values ('teste-isolamento', 'teste-isolamento', false);
delete from public.users where id = 'd0000000-0000-4000-8000-000000000001';

create function pg_temp.entrar(quem text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', quem, true);
  perform set_config('request.jwt.claims', json_build_object('sub', quem, 'role', 'authenticated')::text, true);
end $$;

-- Roda o comando e exige que ele seja recusado ou não alcance nenhuma linha
create function pg_temp.recusa(titulo text, comando text) returns void language plpgsql as $$
declare linhas bigint := 0;
begin
  begin
    execute comando;
    get diagnostics linhas = row_count;
  exception when insufficient_privilege then return;
  end;
  if linhas > 0 then raise exception 'FALHOU: %', titulo; end if;
end $$;

create function pg_temp.aceita(titulo text, comando text) returns void language plpgsql as $$
declare linhas bigint;
begin
  execute comando;
  get diagnostics linhas = row_count;
  if linhas <> 1 then raise exception 'FALHOU: % (% linhas)', titulo, linhas; end if;
end $$;

-- Exige que uma regra do banco recuse o comando, com o código esperado
create function pg_temp.recusa_regra(titulo text, codigo text, comando text) returns void language plpgsql as $$
begin
  begin
    execute comando;
  exception when others then
    if sqlstate = codigo then return; end if;
    raise exception 'FALHOU: % (%)', titulo, sqlerrm;
  end;
  raise exception 'FALHOU: %', titulo;
end $$;

-- Cada conta cria os próprios dados, como o app faz
do $$
declare c text; dono text; empresa text; bruno text; ana text; corte text; marcar text; versao text; extra uuid; repetir text; mudar text; marcado uuid;
begin
  execute 'set local role authenticated';
  foreach c in array array['a', 'b'] loop
    dono := c || '0000000-0000-4000-8000-000000000001';
    perform pg_temp.entrar(dono);
    perform pg_temp.aceita('criar empresa', format($q$insert into public.companies (id, owner_id, company_name, slug, segment, team_size, service_type)
      values ('%s0000000-0000-4000-8000-000000000002', '%s', 'Empresa %s', 'teste-isolamento-%s', 'x', 'solo', 'fixed')$q$, c, dono, c, c));
    perform pg_temp.aceita('dono entra na equipe', format('select 1 from public.employees where is_owner and active and all_services and company_id = %L', c || '0000000-0000-4000-8000-000000000002'));
    perform pg_temp.recusa_regra('desativar o único profissional', 'P0001', format('update public.employees set active = false where is_owner and company_id = %L', c || '0000000-0000-4000-8000-000000000002'));
    perform pg_temp.aceita('criar categoria', format($q$insert into public.service_categories (id, company_id, name) values ('%s0000000-0000-4000-8000-000000000003', '%s0000000-0000-4000-8000-000000000002', 'c')$q$, c, c));
    perform pg_temp.aceita('criar serviço', format($q$insert into public.services (id, company_id, category_id, name) values ('%s0000000-0000-4000-8000-000000000004', '%s0000000-0000-4000-8000-000000000002', '%s0000000-0000-4000-8000-000000000003', 's')$q$, c, c, c));
    perform pg_temp.aceita('criar profissional', format($q$insert into public.employees (id, company_id, name) values ('%s0000000-0000-4000-8000-000000000005', '%s0000000-0000-4000-8000-000000000002', 'e')$q$, c, c));
    perform pg_temp.aceita('criar cliente', format($q$insert into public.clients (id, company_id, name, phone) values ('%s0000000-0000-4000-8000-000000000006', '%s0000000-0000-4000-8000-000000000002', 'k', '11999999999')$q$, c, c));
    perform pg_temp.aceita('criar agendamento', format($q$insert into public.appointments (id, company_id, client_id, employee_id, appointment_date, start_time, end_time) values ('%s0000000-0000-4000-8000-000000000007', '%s0000000-0000-4000-8000-000000000002', '%s0000000-0000-4000-8000-000000000006', '%s0000000-0000-4000-8000-000000000005', current_date + 30, '09:00', '10:00')$q$, c, c, c, c));
    perform pg_temp.aceita('criar folga', format($q$insert into public.schedule_blocks (company_id, employee_id, start_date, end_date) values ('%s0000000-0000-4000-8000-000000000002', '%s0000000-0000-4000-8000-000000000005', '2027-01-10', '2027-01-15')$q$, c, c));
    perform pg_temp.aceita('enviar imagem', format($q$insert into storage.objects (bucket_id, name) values ('company-assets', '%s0000000-0000-4000-8000-000000000002/profile/1.jpg')$q$, c));
    perform pg_temp.aceita('regravar a empresa', format($q$insert into public.companies (owner_id, company_name, slug, segment, team_size, service_type) values ('%s', 'Nova', 'teste-isolamento-%s', 'x', 'solo', 'fixed') on conflict (owner_id) do update set company_name = excluded.company_name$q$, dono, c));
    perform pg_temp.aceita('regravar não repete o dono', format('select 1 from public.employees where is_owner and company_id = %L', c || '0000000-0000-4000-8000-000000000002'));
    perform pg_temp.aceita('escolher serviços', format('select public.set_employee_services(%L, false, array[%L]::uuid[])', c || '0000000-0000-4000-8000-000000000005', c || '0000000-0000-4000-8000-000000000004'));
    perform pg_temp.aceita('lista de serviços gravada', format('select 1 from public.employee_services s join public.employees e on e.id = s.employee_id where not e.all_services and s.company_id = %L', c || '0000000-0000-4000-8000-000000000002'));
    perform pg_temp.recusa_regra('lista de serviços vazia', '22023', format('select public.set_employee_services(%L, false, array[]::uuid[])', c || '0000000-0000-4000-8000-000000000005'));
    -- Agendamentos: horário, encaixe, preço do dia e travas
    empresa := c || '0000000-0000-4000-8000-000000000002';
    bruno := c || '0000000-0000-4000-8000-000000000005';
    ana := c || '0000000-0000-4000-8000-000000000006';
    corte := c || '0000000-0000-4000-8000-000000000004';
    perform pg_temp.aceita('ajustar serviço', format('update public.services set price = 50, duration_minutes = 30 where id = %L', corte));
    marcar := format('select public.save_appointment(null, %L, %L, %L, current_date + 31, %%L, array[%L]::uuid[], %%s, null, %%s)', empresa, ana, bruno, corte);
    execute format(marcar, '10:00', '40', 'false') into marcado;
    perform pg_temp.aceita('marcado com valor ajustado', format('select 1 from public.appointments where id = %L and status = ''confirmed'' and end_time = ''10:30'' and total_price = 40 and original_price = 50', marcado));
    perform pg_temp.recusa_regra('marcar em horário ocupado', 'AG001', format(marcar, '10:15', 'null', 'false'));
    perform pg_temp.recusa_regra('gravar direto em horário ocupado', 'AG001', format('insert into public.appointments (company_id, employee_id, appointment_date, start_time, end_time) values (%L, %L, current_date + 31, ''10:15'', ''10:45'')', empresa, bruno));
    perform pg_temp.aceita('marcar logo depois', format(marcar, '10:30', 'null', 'false'));
    perform pg_temp.recusa_regra('encaixe em horário ocupado', 'AG001', format(marcar, '10:15', 'null', 'true'));
    perform pg_temp.recusa_regra('passar da meia-noite', '22023', format(marcar, '23:30', 'null', 'false'));
    perform pg_temp.recusa_regra('total negativo', '23514', format(marcar, '15:00', '-1', 'false'));
    perform pg_temp.recusa_regra('agendamento sem profissional', 'AG002', format('insert into public.appointments (company_id, appointment_date, start_time, end_time) values (%L, current_date + 31, ''16:00'', ''16:30'')', empresa));
    perform pg_temp.aceita('mudar preço e desativar serviço', format('update public.services set price = 99, duration_minutes = 60, active = false where id = %L', corte));
    perform pg_temp.recusa_regra('marcar serviço desativado', 'AG006', format(marcar, '15:00', 'null', 'false'));
    perform pg_temp.aceita('remarcar mantém preço e duração', format('select public.save_appointment(%L, %L, %L, %L, current_date + 31, ''14:00'', array[%L]::uuid[], null, ''nota'', false, (select updated_at from public.appointments where id = %L))', marcado, empresa, ana, bruno, corte, marcado));
    perform pg_temp.aceita('preço do dia da marcação', format('select 1 from public.appointments a join public.appointment_services i on i.appointment_id = a.id where a.id = %L and a.total_price = 50 and a.end_time = ''14:30'' and i.price = 50', marcado));
    perform pg_temp.aceita('reativar serviço', format('update public.services set active = true, duration_minutes = 30 where id = %L', corte));
    perform pg_temp.recusa_regra('desativar profissional com agenda', 'AG005', format('update public.employees set active = false where id = %L', bruno));
    perform pg_temp.recusa_regra('excluir cliente com agenda', 'AG005', format('update public.clients set active = false where id = %L', ana));
    perform pg_temp.recusa_regra('remarcar para horário ocupado', 'AG001', format('update public.appointments set start_time = ''10:15'', end_time = ''10:45'', allow_conflict = true where id = %L', marcado));
    perform pg_temp.aceita('cancelar', format('update public.appointments set status = ''canceled'' where id = %L', marcado));
    perform pg_temp.recusa_regra('editar cancelado', 'AG004', format('select public.save_appointment(%L, %L, %L, %L, current_date + 31, ''14:00'', array[%L]::uuid[], null, null, false, (select updated_at from public.appointments where id = %L))', marcado, empresa, ana, bruno, corte, marcado));
    perform pg_temp.aceita('horário cancelado fica livre', format(marcar, '14:00', 'null', 'false'));
    perform pg_temp.recusa_regra('desfazer com horário já ocupado', 'AG001', format('update public.appointments set status = ''confirmed'' where id = %L', marcado));
    perform pg_temp.recusa_regra('desfazer com encaixe', 'AG001', format('update public.appointments set status = ''confirmed'', allow_conflict = true where id = %L', marcado));
    -- Versão da tela, envio repetido e serviço alterado
    versao := format('select public.save_appointment(gen_random_uuid(), %L, %L, %L, current_date + 32, ''09:00'', array[%L]::uuid[], null, null, false, null, %%s, %%s)', empresa, ana, bruno, corte);
    perform pg_temp.recusa_regra('preço diferente do mostrado', 'AG007', format(versao, 50, 30));
    perform pg_temp.recusa_regra('duração diferente da mostrada', 'AG007', format(versao, 99, 60));
    execute format(versao, 99, 30) into marcado;
    perform pg_temp.aceita('repetir o envio', format('select public.save_appointment(%L, %L, %L, %L, current_date + 32, ''09:00'', array[%L]::uuid[], null, null, false, null, 99, 30)', marcado, empresa, ana, bruno, corte));
    perform pg_temp.recusa_regra('repetir o envio com outra hora', 'AG008', format('select public.save_appointment(%L, %L, %L, %L, current_date + 32, ''15:00'', array[%L]::uuid[], null, null, false, null, 99, 30)', marcado, empresa, ana, bruno, corte));
    perform pg_temp.recusa_regra('repetir o envio com preço novo', 'AG008', format('select public.save_appointment(%L, %L, %L, %L, current_date + 32, ''09:00'', array[%L]::uuid[], null, null, false, null, 120, 30)', marcado, empresa, ana, bruno, corte));
    perform pg_temp.recusa_regra('repetir o envio com duração nova', 'AG008', format('select public.save_appointment(%L, %L, %L, %L, current_date + 32, ''09:00'', array[%L]::uuid[], null, null, false, null, 99, 45)', marcado, empresa, ana, bruno, corte));
    perform pg_temp.aceita('o já gravado não muda', format('select 1 from public.appointments where id = %L and start_time = ''09:00''', marcado));
    versao := format('select public.save_appointment(%L, %L, %L, %L, current_date + 32, ''09:00'', array[%L]::uuid[], null, %%L, false, %%s, 99, 30)', marcado, empresa, ana, bruno, corte);
    perform pg_temp.aceita('repetir o envio não duplica', format('select 1 from public.appointments where company_id = %L and appointment_date = current_date + 32 having count(*) = 1', empresa));
    perform pg_temp.recusa_regra('editar versão antiga', 'AG004', format(versao, 'y', '''2020-01-01''::timestamptz'));
    perform pg_temp.recusa_regra('repetir o envio com outra nota', 'AG008', format(versao, 'y', 'null'));
    perform pg_temp.aceita('editar versão atual', format(versao, 'y', format('(select updated_at from public.appointments where id = %L)', marcado)));
    -- Centavos: a soma do app pode vir com sobra
    execute format('insert into public.services (company_id, name, price, duration_minutes) values (%L, ''centavos'', 19.90, 10) returning id', empresa) into extra;
    execute format('update public.services set price = 89.90 where id = %L', corte);
    execute format('insert into public.employee_services (company_id, employee_id, service_id) values (%L, %L, %L)', empresa, bruno, extra);
    perform pg_temp.aceita('soma com centavos', format('select public.save_appointment(null, %L, %L, %L, current_date + 34, ''09:00'', array[%L, %L]::uuid[], null, null, false, null, 109.80000000000001, 40)', empresa, ana, bruno, corte, extra));
    -- Repetição: grava tudo ou nada, muda e cancela em conjunto
    repetir := format('select public.save_appointment_series(%L, null, array[%L, %L]::uuid[], array[current_date + 41, current_date + 48], array[null, null]::timestamptz[], %L, %L, %L, %%L, array[%L]::uuid[], null, null, 89.90, 30)', c || '0000000-0000-4000-8000-000000000020', c || '0000000-0000-4000-8000-000000000021', c || '0000000-0000-4000-8000-000000000022', empresa, ana, bruno, corte);
    perform pg_temp.aceita('ocupar a segunda data', format('select public.save_appointment(null, %L, %L, %L, current_date + 48, ''09:00'', array[%L]::uuid[], null, null, false)', empresa, ana, bruno, corte));
    perform pg_temp.recusa_regra('repetição com data ocupada', 'AG001', format(repetir, '09:00'));
    perform pg_temp.recusa('repetição pela metade', format('select 1 from public.appointments where company_id = %L and appointment_date = current_date + 41', empresa));
    perform pg_temp.aceita('repetição gravada', format(repetir, '10:00'));
    perform pg_temp.aceita('repetir o envio da repetição', format(repetir, '10:00'));
    perform pg_temp.recusa_regra('reenvio com menos datas', 'AG008', format('select public.save_appointment_series(%L, null, array[%L]::uuid[], array[current_date + 41], array[null]::timestamptz[], %L, %L, %L, ''10:00'', array[%L]::uuid[], null, null, 89.90, 30)', c || '0000000-0000-4000-8000-000000000020', c || '0000000-0000-4000-8000-000000000021', empresa, ana, bruno, corte));
    perform pg_temp.aceita('repetição ligada pela série', format('select 1 from public.appointments where company_id = %L and series_id = %L having count(*) = 2', empresa, c || '0000000-0000-4000-8000-000000000020'));
    versao := format('(select array_agg(updated_at order by appointment_date desc) from public.appointments where series_id = %L)', c || '0000000-0000-4000-8000-000000000020');
    mudar := format('select public.save_appointment_series(%L, %L, array[%L, %L]::uuid[], array[current_date + 55, current_date + 48], %%s, %L, %L, %L, ''10:00'', array[%L]::uuid[], null, ''x'', 89.90, 30)', c || '0000000-0000-4000-8000-000000000020', c || '0000000-0000-4000-8000-000000000021', c || '0000000-0000-4000-8000-000000000022', c || '0000000-0000-4000-8000-000000000021', empresa, ana, bruno, corte);
    perform pg_temp.recusa_regra('mudar repetição com versão antiga', 'AG004', format(mudar, 'array[now(), ''2020-01-01'']::timestamptz[]'));
    perform pg_temp.aceita('adiar um para o lugar do outro', format(mudar, versao));
    perform pg_temp.recusa_regra('cancelar com versão antiga', 'AG004', format('select public.cancel_appointments(%L, array[%L, %L]::uuid[], array[now(), ''2020-01-01'']::timestamptz[])', empresa, c || '0000000-0000-4000-8000-000000000022', c || '0000000-0000-4000-8000-000000000021'));
    perform pg_temp.aceita('nenhum cancelado pela metade', format('select 1 from public.appointments where series_id = %L and status = ''confirmed'' having count(*) = 2', c || '0000000-0000-4000-8000-000000000020'));
    perform pg_temp.aceita('cancelar este e os próximos', format('select public.cancel_appointments(%L, array[%L, %L]::uuid[], %s)', empresa, c || '0000000-0000-4000-8000-000000000022', c || '0000000-0000-4000-8000-000000000021', versao));
    perform pg_temp.aceita('repetição cancelada', format('select 1 from public.appointments where series_id = %L and status = ''canceled'' having count(*) = 2', c || '0000000-0000-4000-8000-000000000020'));
    perform pg_temp.recusa_regra('situação inventada', '23514', format('update public.appointments set status = ''x'' where id = %L', marcado));
    perform pg_temp.recusa_regra('pagamento inventado', '23514', format('update public.appointments set payment_method = ''x'' where id = %L', marcado));
    perform pg_temp.recusa('excluir agendamento', 'delete from public.appointments');
    perform pg_temp.recusa('excluir cliente', 'delete from public.clients');
    execute format('update public.appointments set status = ''no_show'' where company_id = %L', empresa);
    execute format('insert into public.appointments (id, company_id, employee_id, appointment_date, start_time, end_time) values (%L, %L, %L, current_date - 1, ''10:00'', ''10:30'')', c || '0000000-0000-4000-8000-000000000017', empresa, bruno);
    perform pg_temp.aceita('excluir cliente sem agenda', format('update public.clients set active = false where id = %L', ana));
    perform pg_temp.recusa_regra('marcar para cliente excluído', 'AG003', format(marcar, '17:00', 'null', 'false'));
    perform pg_temp.aceita('voltar cliente', format('update public.clients set active = true where id = %L', ana));
    perform pg_temp.aceita('desativar com outro ativo', format('update public.employees set active = false where id = %L', c || '0000000-0000-4000-8000-000000000005'));
    perform pg_temp.recusa_regra('desativar o último ativo', 'P0001', format('update public.employees set active = false where is_owner and company_id = %L', c || '0000000-0000-4000-8000-000000000002'));
    perform pg_temp.recusa_regra('marcar com profissional desativado', 'AG002', format(marcar, '18:00', 'null', 'false'));
    perform pg_temp.recusa_regra('remarcar com profissional desativado', 'AG002', format('update public.appointments set appointment_date = current_date + 33 where id = %L', c || '0000000-0000-4000-8000-000000000017'));
    perform pg_temp.aceita('reativar', format('update public.employees set active = true where id = %L', c || '0000000-0000-4000-8000-000000000005'));
    perform pg_temp.recusa_regra('segundo dono na empresa', '23505', format('update public.employees set is_owner = true where id = %L', c || '0000000-0000-4000-8000-000000000005'));
    perform pg_temp.recusa('excluir profissional', 'delete from public.employees');
  end loop;
end $$;

-- Conta A contra os dados da conta B
do $$
declare t text; de_b text := 'b0000000-0000-4000-8000-000000000002'; de_a text := 'a0000000-0000-4000-8000-000000000002';
begin
  execute 'set local role authenticated';
  perform pg_temp.entrar('a0000000-0000-4000-8000-000000000001');
  foreach t in array array['service_categories', 'services', 'employees', 'clients', 'appointments', 'schedule_blocks', 'employee_services', 'appointment_services'] loop
    perform pg_temp.recusa('ler ' || t, format('select 1 from public.%I where company_id = %L', t, de_b));
    perform pg_temp.recusa('alterar ' || t, format('update public.%I set company_id = company_id where company_id = %L', t, de_b));
    perform pg_temp.recusa('passar para a outra empresa: ' || t, format('update public.%I set company_id = %L where company_id = %L', t, de_b, de_a));
    perform pg_temp.recusa('apagar ' || t, format('delete from public.%I where company_id = %L', t, de_b));
  end loop;
  perform pg_temp.recusa('criar categoria', format('insert into public.service_categories (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('criar serviço', format('insert into public.services (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('criar profissional', format('insert into public.employees (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('criar cliente', format('insert into public.clients (company_id, name, phone) values (%L, ''x'', ''11888888888'')', de_b));
  perform pg_temp.recusa('criar agendamento', format('insert into public.appointments (company_id, employee_id, appointment_date, start_time, end_time) values (%L, ''b0000000-0000-4000-8000-000000000005'', current_date + 30, ''19:00'', ''20:00'')', de_b));
  perform pg_temp.recusa('usar categoria de B', format('insert into public.services (company_id, category_id, name) values (%L, ''b0000000-0000-4000-8000-000000000003'', ''x'')', de_a));
  perform pg_temp.recusa('usar cliente de B', format('insert into public.appointments (company_id, client_id, employee_id, appointment_date, start_time, end_time) values (%L, ''b0000000-0000-4000-8000-000000000006'', ''a0000000-0000-4000-8000-000000000005'', current_date + 30, ''19:00'', ''20:00'')', de_a));
  perform pg_temp.recusa('usar profissional de B', format('insert into public.appointments (company_id, employee_id, appointment_date, start_time, end_time) values (%L, ''b0000000-0000-4000-8000-000000000005'', ''2027-01-01'', ''09:00'', ''10:00'')', de_a));
  perform pg_temp.recusa('criar folga', format('insert into public.schedule_blocks (company_id, start_date, end_date) values (%L, ''2027-01-01'', ''2027-01-01'')', de_b));
  perform pg_temp.recusa('folga com profissional de B', format('insert into public.schedule_blocks (company_id, employee_id, start_date, end_date) values (%L, ''b0000000-0000-4000-8000-000000000005'', ''2027-01-01'', ''2027-01-01'')', de_a));
  perform pg_temp.recusa('vincular serviço em B', format('insert into public.employee_services (employee_id, service_id, company_id) values (''b0000000-0000-4000-8000-000000000005'', ''b0000000-0000-4000-8000-000000000004'', %L) on conflict do nothing', de_b));
  perform pg_temp.recusa('vincular serviço de B', format('insert into public.employee_services (employee_id, service_id, company_id) values (''a0000000-0000-4000-8000-000000000005'', ''b0000000-0000-4000-8000-000000000004'', %L)', de_a));
  perform pg_temp.recusa('vincular profissional de B', format('insert into public.employee_services (employee_id, service_id, company_id) values (''b0000000-0000-4000-8000-000000000005'', ''a0000000-0000-4000-8000-000000000004'', %L)', de_a));
  perform pg_temp.recusa('escolher serviço de B', 'select public.set_employee_services(''a0000000-0000-4000-8000-000000000005'', false, array[''b0000000-0000-4000-8000-000000000004'']::uuid[])');
  perform pg_temp.aceita('a lista anterior continua', 'select 1 from public.employee_services where service_id = ''a0000000-0000-4000-8000-000000000004''');
  perform pg_temp.recusa_regra('mudar serviços de profissional de B', 'P0002', 'select public.set_employee_services(''b0000000-0000-4000-8000-000000000005'', true, null)');
  perform pg_temp.recusa_regra('marcar com serviço de B', 'AG006', format('select public.save_appointment(null, %L, ''a0000000-0000-4000-8000-000000000006'', ''a0000000-0000-4000-8000-000000000005'', current_date + 40, ''09:00'', array[''b0000000-0000-4000-8000-000000000004'']::uuid[], null, null, false)', de_a));
  perform pg_temp.recusa_regra('marcar com profissional de B', 'AG002', format('select public.save_appointment(null, %L, ''a0000000-0000-4000-8000-000000000006'', ''b0000000-0000-4000-8000-000000000005'', current_date + 40, ''09:00'', array[''a0000000-0000-4000-8000-000000000004'']::uuid[], null, null, false)', de_a));
  perform pg_temp.recusa('marcar para cliente de B', format('select public.save_appointment(null, %L, ''b0000000-0000-4000-8000-000000000006'', ''a0000000-0000-4000-8000-000000000005'', current_date + 40, ''09:00'', array[''a0000000-0000-4000-8000-000000000004'']::uuid[], null, null, false)', de_a));
  perform pg_temp.recusa_regra('editar agendamento de B', 'AG004', format('select public.save_appointment(''b0000000-0000-4000-8000-000000000007'', %L, ''a0000000-0000-4000-8000-000000000006'', ''a0000000-0000-4000-8000-000000000005'', current_date + 40, ''09:00'', array[''a0000000-0000-4000-8000-000000000004'']::uuid[], null, null, false, now())', de_a));
  perform pg_temp.recusa_regra('cancelar agendamento de B', 'AG004', format('select public.cancel_appointments(%L, array[''b0000000-0000-4000-8000-000000000007'']::uuid[], array[now()])', de_b));
  perform pg_temp.recusa_regra('mudar repetição de B', 'AG004', format('select public.save_appointment_series(gen_random_uuid(), null, array[''b0000000-0000-4000-8000-000000000007'']::uuid[], array[current_date + 60], array[now()], %L, ''a0000000-0000-4000-8000-000000000006'', ''a0000000-0000-4000-8000-000000000005'', ''09:00'', array[''a0000000-0000-4000-8000-000000000004'']::uuid[], null, null, 1, 1)', de_a));
  perform pg_temp.recusa('serviço em agendamento de B', format('insert into public.appointment_services (appointment_id, company_id, name, price, duration_minutes) values (''b0000000-0000-4000-8000-000000000007'', %L, ''x'', 1, 1)', de_a));
  perform pg_temp.recusa('ler tentativas da página', 'select 1 from public.booking_attempts');
  perform pg_temp.recusa('ler empresa', format('select 1 from public.companies where id = %L', de_b));
  perform pg_temp.recusa('alterar empresa', format('update public.companies set company_name = ''x'' where id = %L', de_b));
  perform pg_temp.recusa('apagar empresa', format('delete from public.companies where id = %L', de_b));
  perform pg_temp.recusa('dar a empresa a outra pessoa', format('update public.companies set owner_id = gen_random_uuid() where id = %L', de_a));
  perform pg_temp.recusa('criar empresa para outra pessoa', $q$insert into public.companies (owner_id, company_name, slug, segment, team_size, service_type)
    values ('d0000000-0000-4000-8000-000000000001', 'x', 'teste-isolamento-d', 'x', 'solo', 'fixed')$q$);
  perform pg_temp.recusa('criar empresa sem dono', $q$insert into public.companies (company_name, slug, segment, team_size, service_type)
    values ('x', 'teste-isolamento-e', 'x', 'solo', 'fixed')$q$);
  perform pg_temp.recusa('criar usuário', $q$insert into public.users (id, email) values ('d0000000-0000-4000-8000-000000000001', 'x')$q$);
  perform pg_temp.recusa('enviar para outro bucket', format('insert into storage.objects (bucket_id, name) values (''teste-isolamento'', %L)', de_a || '/x.jpg'));
  perform pg_temp.recusa('ler usuário', 'select 1 from public.users where id = ''b0000000-0000-4000-8000-000000000001''');
  perform pg_temp.recusa('alterar usuário', 'update public.users set name = ''x'' where id = ''b0000000-0000-4000-8000-000000000001''');
  perform pg_temp.recusa('listar imagens', format('select 1 from storage.objects where name like %L', de_b || '/%'));
  perform pg_temp.recusa('trocar imagem', format('update storage.objects set name = name where name like %L', de_b || '/%'));
  perform pg_temp.recusa('enviar imagem', format('insert into storage.objects (bucket_id, name) values (''company-assets'', %L)', de_b || '/profile/x.jpg'));
  perform pg_temp.recusa('enviar imagem fora de pasta', 'insert into storage.objects (bucket_id, name) values (''company-assets'', ''x.jpg'')');
  -- O Supabase bloqueia apagar arquivos por SQL; lá, esta regra é testada pelo app
  begin
    perform pg_temp.recusa('apagar imagem', format('delete from storage.objects where name like %L', de_b || '/%'));
  exception when others then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;
  perform pg_temp.aceita('usuário da conta existe', 'select 1 from public.users');
end $$;

-- Quem não entrou não vê nem grava nada
do $$
declare t text; de_b text := 'b0000000-0000-4000-8000-000000000002';
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  foreach t in array array['public.users', 'public.companies', 'public.service_categories', 'public.services', 'public.employees', 'public.clients', 'public.appointments', 'public.schedule_blocks', 'public.employee_services', 'public.appointment_services', 'public.booking_attempts', 'storage.objects'] loop
    perform pg_temp.recusa('visitante lê ' || t, format('select 1 from %s', t));
  end loop;
  perform pg_temp.recusa('visitante cria empresa', $q$insert into public.companies (company_name, slug, segment, team_size, service_type) values ('x', 'teste-isolamento-f', 'x', 'solo', 'fixed')$q$);
  perform pg_temp.recusa('visitante cria categoria', format('insert into public.service_categories (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('visitante cria serviço', format('insert into public.services (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('visitante cria profissional', format('insert into public.employees (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('visitante cria cliente', format('insert into public.clients (company_id, name, phone) values (%L, ''x'', ''11777777777'')', de_b));
  perform pg_temp.recusa('visitante cria agendamento', format('insert into public.appointments (company_id, employee_id, appointment_date, start_time, end_time) values (%L, ''b0000000-0000-4000-8000-000000000005'', current_date + 30, ''19:00'', ''20:00'')', de_b));
  perform pg_temp.recusa('visitante cria folga', format('insert into public.schedule_blocks (company_id, start_date, end_date) values (%L, ''2027-01-01'', ''2027-01-01'')', de_b));
  perform pg_temp.recusa('visitante vincula serviço', format('insert into public.employee_services (employee_id, service_id, company_id) values (''b0000000-0000-4000-8000-000000000005'', ''b0000000-0000-4000-8000-000000000004'', %L) on conflict do nothing', de_b));
  perform pg_temp.recusa('visitante escolhe serviços', 'select public.set_employee_services(''b0000000-0000-4000-8000-000000000005'', true, null)');
  perform pg_temp.recusa('visitante cancela', format('select public.cancel_appointments(%L, array[gen_random_uuid()], array[now()])', de_b));
  perform pg_temp.recusa('visitante repete', format('select public.save_appointment_series(gen_random_uuid(), null, array[gen_random_uuid()], array[current_date], array[null]::timestamptz[], %L, null, null, ''09:00'', array[]::uuid[], null, null, 1, 1)', de_b));
  perform pg_temp.recusa('visitante marca', format('select public.save_appointment(null, %L, null, null, current_date, ''09:00'', array[]::uuid[], null, null, false)', de_b));
  perform pg_temp.recusa('visitante envia imagem', format('insert into storage.objects (bucket_id, name) values (''company-assets'', %L)', de_b || '/x.jpg'));
end $$;

reset role;
select 'ISOLAMENTO OK' as resultado;
rollback;
