-- Exclusão de conta, só no banco local. Tudo é desfeito no fim (rollback).
begin;
-- Na cópia da estrutura real já existem contas de exemplo
delete from auth.users; delete from public.companies; delete from storage.objects;
create function pg_temp.confere(titulo text, certo boolean) returns void language plpgsql as $$
begin if certo is not true then raise exception 'FALHOU: %', titulo; end if; end $$;
create function pg_temp.entrar(c text) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', case when c = '' then '' else c || '0000000-0000-4000-8000-000000000001' end, true);
  execute 'set local role ' || case when c = '' then 'anon' else 'authenticated' end;
end $$;
-- Devolve o código do erro, ou o número de linhas alcançadas
create function pg_temp.tenta(comando text) returns text language plpgsql as $$
declare n bigint;
begin execute comando; get diagnostics n = row_count; return n::text;
exception when others then return sqlstate; end $$;
create function pg_temp.id(c text, n integer) returns uuid language sql as $$ select (c || '0000000-0000-4000-8000-00000000000' || n)::uuid $$;

insert into auth.users (id, email) select pg_temp.id(c, 1), c || '@conta.local' from unnest(array['a', 'b', 'c']) c;
do $$
declare c text; hoje date := public.page_now()::date;
begin
  foreach c in array array['a', 'b'] loop
    insert into public.companies (id, owner_id, company_name, slug, segment, team_size, service_type, booking_page_enabled)
      values (pg_temp.id(c, 2), pg_temp.id(c, 1), 'E', 'conta-' || c, 'x', 'solo', 'fixed', true);
    insert into public.service_categories (id, company_id, name) values (pg_temp.id(c, 3), pg_temp.id(c, 2), 'c');
    insert into public.services (id, company_id, category_id, name, price, duration_minutes) values (pg_temp.id(c, 4), pg_temp.id(c, 2), pg_temp.id(c, 3), 's', 10, 30);
    insert into public.employees (id, company_id, name) values (pg_temp.id(c, 5), pg_temp.id(c, 2), 'e');
    insert into public.clients (id, company_id, name, phone) values (pg_temp.id(c, 6), pg_temp.id(c, 2), 'k', '11999999999');
    insert into public.employee_services (employee_id, service_id, company_id) values (pg_temp.id(c, 5), pg_temp.id(c, 4), pg_temp.id(c, 2));
    insert into public.schedule_blocks (id, company_id, start_date, end_date) values (pg_temp.id(c, 7), pg_temp.id(c, 2), hoje + 50, hoje + 51);
    insert into public.booking_attempts (company_id, ip_hash) values (pg_temp.id(c, 2), 'x');
    insert into public.appointments (company_id, client_id, employee_id, appointment_date, start_time, end_time, status, notes)
      select pg_temp.id(c, 2), pg_temp.id(c, 6), pg_temp.id(c, 5), hoje + d, '10:00', '10:30', s, n
      from (values (-1, 'confirmed', 'passado'), (1, 'pending', 'futuro'), (40, 'confirmed', 'futuro'), (2, 'completed', 'feito')) v(d, s, n);
    insert into public.appointment_services (appointment_id, company_id, service_id, name, price, duration_minutes)
      select id, company_id, pg_temp.id(c, 4), 's', 10, 30 from public.appointments where company_id = pg_temp.id(c, 2);
    insert into storage.objects (bucket_id, name) values ('company-assets', pg_temp.id(c, 2) || '/profile/1.jpg');
  end loop;
end $$;

do $$
declare quando timestamptz; t text; r jsonb;
begin
  -- Visitante e tabela fechada
  perform pg_temp.entrar('');
  foreach t in array array['request_account_deletion', 'cancel_account_deletion', 'account_purge_date', 'account_future_appointments', 'claim_account_purges'] loop
    perform pg_temp.confere('visitante usa ' || t, pg_temp.tenta('select public.' || t || '()') = '42501');
  end loop;
  perform pg_temp.confere('visitante lê exclusões', pg_temp.tenta('select 1 from public.account_deletions') = '42501');
  perform pg_temp.entrar('a');
  perform pg_temp.confere('dono grava exclusão direto', pg_temp.tenta('insert into public.account_deletions (user_id) values (auth.uid())') = '42501');
  perform pg_temp.confere('dono lê a tabela de exclusões', pg_temp.tenta('select 1 from public.account_deletions') = '42501');
  perform pg_temp.confere('dono faz a limpeza', pg_temp.tenta('select public.claim_account_purges()') = '42501');

  -- Pedido
  perform pg_temp.confere('conta quantos serão cancelados', public.account_future_appointments() = 2);
  perform pg_temp.confere('sem pedido', public.account_purge_date() is null);
  quando := public.request_account_deletion();
  perform pg_temp.confere('prazo de 30 dias', quando = now() + interval '30 days' and public.account_purge_date() = quando);
  reset role;
  update public.account_deletions set purge_at = purge_at - interval '1 day';
  perform pg_temp.entrar('a');
  perform pg_temp.confere('repetir não muda a data', public.request_account_deletion() = quando - interval '1 day');
  reset role;
  perform pg_temp.confere('cancela só os futuros', (select count(*) = 2 and bool_and(notes = 'futuro') from public.appointments where status = 'canceled'));
  perform pg_temp.confere('cancela só os da conta', (select bool_and(company_id = pg_temp.id('a', 2)) from public.appointments where status = 'canceled'));

  -- Página
  perform pg_temp.entrar('');
  perform pg_temp.confere('página some', public.page_company('conta-a') ->> 'reason' = 'not_found' and public.page_company('conta-b') ->> 'reason' is distinct from 'not_found');
  perform pg_temp.confere('sem horários', public.page_slots('conta-a', array[pg_temp.id('a', 4)], null, current_date, 7) ->> 'reason' = 'not_found');
  r := public.page_book('conta-a', repeat('x', 43), array[pg_temp.id('a', 4)], null, current_date + 5, '10:00', 'Ana', '11988887777', null, null, null, null, 'pix', 10, 30);
  perform pg_temp.confere('página não marca', r ->> 'reason' = 'not_found');

  -- Mudanças recusadas nos 30 dias
  perform pg_temp.entrar('a');
  perform pg_temp.confere('ainda lê os dados', (select count(*) = 1 from public.companies));
  foreach t in array array['companies', 'service_categories', 'services', 'employees', 'employee_services', 'clients', 'appointments', 'appointment_services', 'schedule_blocks'] loop
    perform pg_temp.confere('altera ' || t, pg_temp.tenta(format('update public.%I set created_at = created_at', t)) in ('0', '42703')
      and pg_temp.tenta(format('update public.%I set %I = %1$I.%2$I', t, case t when 'companies' then 'owner_id' else 'company_id' end)) = '0');
    perform pg_temp.confere('apaga ' || t, pg_temp.tenta(format('delete from public.%I', t)) in ('0', '42501'));
  end loop;
  perform pg_temp.confere('cria cliente', pg_temp.tenta(format('insert into public.clients (company_id, name, phone) values (%L, ''x'', ''11911111111'')', pg_temp.id('a', 2))) = '42501');
  perform pg_temp.confere('cria serviço', pg_temp.tenta(format('insert into public.services (company_id, name) values (%L, ''x'')', pg_temp.id('a', 2))) = '42501');
  perform pg_temp.confere('cria folga', pg_temp.tenta(format('insert into public.schedule_blocks (company_id, start_date, end_date) values (%L, ''2030-01-01'', ''2030-01-01'')', pg_temp.id('a', 2))) = '42501');
  perform pg_temp.confere('envia imagem', pg_temp.tenta(format('insert into storage.objects (bucket_id, name) values (''company-assets'', %L)', pg_temp.id('a', 2) || '/x.jpg')) = '42501');
  perform pg_temp.confere('marca pelo app', pg_temp.tenta(format('select public.save_appointment(null, %L, %L, %L, current_date + 9, ''10:00'', array[%L]::uuid[], null, null, false)',
    pg_temp.id('a', 2), pg_temp.id('a', 6), pg_temp.id('a', 5), pg_temp.id('a', 4))) = '42501');

  -- Outra conta
  perform pg_temp.entrar('b');
  perform pg_temp.confere('vê a exclusão de outra conta', public.account_purge_date() is null);
  perform public.cancel_account_deletion();
  perform pg_temp.confere('outra conta continua gravando', pg_temp.tenta('update public.clients set name = name') = '1');
  perform pg_temp.entrar('a');
  perform pg_temp.confere('outra conta cancelou a exclusão', public.account_purge_date() is not null);

  -- Desistir
  perform public.cancel_account_deletion();
  perform public.cancel_account_deletion();
  perform pg_temp.confere('desistir remove o pedido', public.account_purge_date() is null);
  perform pg_temp.confere('desistir devolve a página', (select booking_page_enabled from public.companies));
  perform pg_temp.confere('desistir não devolve atendimentos', (select count(*) = 2 from public.appointments where status = 'canceled'));
  perform pg_temp.confere('desistir libera as mudanças', pg_temp.tenta('update public.clients set name = name') = '1');
  update public.companies set booking_page_enabled = false;
  perform public.request_account_deletion();
  perform public.cancel_account_deletion();
  perform pg_temp.confere('página desligada continua desligada', (select not booking_page_enabled from public.companies));

  -- Conta sem empresa também pode sair
  perform pg_temp.entrar('c');
  perform pg_temp.confere('sem empresa', public.request_account_deletion() is not null);
  perform pg_temp.confere('sem empresa não cria', pg_temp.tenta('insert into public.companies (owner_id, company_name, slug, segment, team_size, service_type) values (auth.uid(), ''x'', ''conta-c'', ''x'', ''solo'', ''fixed'')') = '42501');

  -- Limpeza
  perform pg_temp.entrar('a');
  perform public.request_account_deletion();
  set local role service_role;
  perform pg_temp.confere('antes do prazo não limpa', (select count(*) = 0 from public.claim_account_purges()));
  reset role;
  update public.account_deletions set purge_at = now() where user_id = pg_temp.id('a', 1);
  set local role service_role;
  perform pg_temp.confere('vencida é reservada', (select count(*) = 1 and bool_and(user_id = pg_temp.id('a', 1) and company_id = pg_temp.id('a', 2)) from public.claim_account_purges()));
  perform pg_temp.confere('reservada não repete', (select count(*) = 0 from public.claim_account_purges()));
  perform pg_temp.entrar('a');
  perform pg_temp.confere('desistir durante a limpeza', pg_temp.tenta('select public.cancel_account_deletion()') = 'CT001');
  reset role;
  update public.account_deletions set purging_at = now() - interval '2 hours' where user_id = pg_temp.id('a', 1);
  set local role service_role;
  perform pg_temp.confere('a que falhou volta', (select count(*) = 1 from public.claim_account_purges()));
  reset role;
end $$;

-- Toda tabela da empresa, inclusive as que forem criadas depois, e as imagens têm as três travas dos 30 dias
do $$
declare t text; c text;
begin
  for t in select distinct p.tablename from pg_policies p where p.permissive = 'PERMISSIVE' and p.cmd <> 'SELECT'
    and ((p.schemaname = 'storage' and p.tablename = 'objects') or (p.schemaname = 'public' and exists (
      select 1 from information_schema.columns i where i.table_schema = 'public' and i.table_name = p.tablename and i.column_name in ('company_id', 'owner_id')))) loop
    foreach c in array array['INSERT', 'UPDATE', 'DELETE'] loop
      perform pg_temp.confere('trava ' || c || ' em ' || t, exists (select 1 from pg_policies p where p.tablename = t and p.permissive = 'RESTRICTIVE' and p.cmd = c
        and 'authenticated' = any(p.roles) and case c when 'INSERT' then p.with_check else p.qual end like '%NOT %account_is_closing()%'));
    end loop;
  end loop;
end $$;

-- Apagar o usuário não deixa nada em nenhuma tabela com dono ou empresa, inclusive nas que forem criadas depois
do $$
declare t record; n bigint; antes jsonb := '{}'; tabelas integer := 0;
begin
  for t in select table_name, column_name from information_schema.columns where table_schema = 'public' and column_name in ('company_id', 'owner_id', 'user_id') order by 1 loop
    execute format('select count(*) from public.%I where %I = any($1)', t.table_name, t.column_name) into n using array[pg_temp.id('b', 1), pg_temp.id('b', 2)];
    antes := antes || jsonb_build_object(t.table_name, n); tabelas := tabelas + 1;
  end loop;
  perform pg_temp.confere('tabelas conferidas', tabelas >= 11);
  delete from auth.users where id = pg_temp.id('a', 1);
  for t in select table_name, column_name from information_schema.columns where table_schema = 'public' and column_name in ('company_id', 'owner_id', 'user_id') loop
    execute format('select count(*) from public.%I where %I = any($1)', t.table_name, t.column_name) into n using array[pg_temp.id('a', 1), pg_temp.id('a', 2)];
    perform pg_temp.confere('sobrou em ' || t.table_name, n = 0);
    execute format('select count(*) from public.%I where %I = any($1)', t.table_name, t.column_name) into n using array[pg_temp.id('b', 1), pg_temp.id('b', 2)];
    perform pg_temp.confere('outra empresa em ' || t.table_name, n = (antes ->> t.table_name)::bigint);
  end loop;
  perform pg_temp.confere('sobrou em users', not exists (select 1 from public.users where id = pg_temp.id('a', 1)) and exists (select 1 from public.users where id = pg_temp.id('b', 1)));
end $$;

select 'CONTA OK' as resultado;
rollback;
