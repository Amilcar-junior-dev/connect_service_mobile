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
declare c text; dono text;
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
    perform pg_temp.aceita('criar agendamento', format($q$insert into public.appointments (id, company_id, client_id, employee_id, appointment_date, start_time, end_time) values ('%s0000000-0000-4000-8000-000000000007', '%s0000000-0000-4000-8000-000000000002', '%s0000000-0000-4000-8000-000000000006', '%s0000000-0000-4000-8000-000000000005', '2027-01-01', '09:00', '10:00')$q$, c, c, c, c));
    perform pg_temp.aceita('criar folga', format($q$insert into public.schedule_blocks (company_id, employee_id, start_date, end_date) values ('%s0000000-0000-4000-8000-000000000002', '%s0000000-0000-4000-8000-000000000005', '2027-01-10', '2027-01-15')$q$, c, c));
    perform pg_temp.aceita('enviar imagem', format($q$insert into storage.objects (bucket_id, name) values ('company-assets', '%s0000000-0000-4000-8000-000000000002/profile/1.jpg')$q$, c));
    perform pg_temp.aceita('regravar a empresa', format($q$insert into public.companies (owner_id, company_name, slug, segment, team_size, service_type) values ('%s', 'Nova', 'teste-isolamento-%s', 'x', 'solo', 'fixed') on conflict (owner_id) do update set company_name = excluded.company_name$q$, dono, c));
    perform pg_temp.aceita('regravar não repete o dono', format('select 1 from public.employees where is_owner and company_id = %L', c || '0000000-0000-4000-8000-000000000002'));
    perform pg_temp.aceita('escolher serviços', format('select public.set_employee_services(%L, false, array[%L]::uuid[])', c || '0000000-0000-4000-8000-000000000005', c || '0000000-0000-4000-8000-000000000004'));
    perform pg_temp.aceita('lista de serviços gravada', format('select 1 from public.employee_services s join public.employees e on e.id = s.employee_id where not e.all_services and s.company_id = %L', c || '0000000-0000-4000-8000-000000000002'));
    perform pg_temp.recusa_regra('lista de serviços vazia', '22023', format('select public.set_employee_services(%L, false, array[]::uuid[])', c || '0000000-0000-4000-8000-000000000005'));
    perform pg_temp.aceita('desativar com outro ativo', format('update public.employees set active = false where id = %L', c || '0000000-0000-4000-8000-000000000005'));
    perform pg_temp.recusa_regra('desativar o último ativo', 'P0001', format('update public.employees set active = false where is_owner and company_id = %L', c || '0000000-0000-4000-8000-000000000002'));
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
  foreach t in array array['service_categories', 'services', 'employees', 'clients', 'appointments', 'schedule_blocks', 'employee_services'] loop
    perform pg_temp.recusa('ler ' || t, format('select 1 from public.%I where company_id = %L', t, de_b));
    perform pg_temp.recusa('alterar ' || t, format('update public.%I set company_id = company_id where company_id = %L', t, de_b));
    perform pg_temp.recusa('passar para a outra empresa: ' || t, format('update public.%I set company_id = %L where company_id = %L', t, de_b, de_a));
    perform pg_temp.recusa('apagar ' || t, format('delete from public.%I where company_id = %L', t, de_b));
  end loop;
  perform pg_temp.recusa('criar categoria', format('insert into public.service_categories (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('criar serviço', format('insert into public.services (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('criar profissional', format('insert into public.employees (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('criar cliente', format('insert into public.clients (company_id, name, phone) values (%L, ''x'', ''11888888888'')', de_b));
  perform pg_temp.recusa('criar agendamento', format('insert into public.appointments (company_id, appointment_date, start_time, end_time) values (%L, ''2027-01-01'', ''09:00'', ''10:00'')', de_b));
  perform pg_temp.recusa('usar categoria de B', format('insert into public.services (company_id, category_id, name) values (%L, ''b0000000-0000-4000-8000-000000000003'', ''x'')', de_a));
  perform pg_temp.recusa('usar cliente de B', format('insert into public.appointments (company_id, client_id, appointment_date, start_time, end_time) values (%L, ''b0000000-0000-4000-8000-000000000006'', ''2027-01-01'', ''09:00'', ''10:00'')', de_a));
  perform pg_temp.recusa('usar profissional de B', format('insert into public.appointments (company_id, employee_id, appointment_date, start_time, end_time) values (%L, ''b0000000-0000-4000-8000-000000000005'', ''2027-01-01'', ''09:00'', ''10:00'')', de_a));
  perform pg_temp.recusa('criar folga', format('insert into public.schedule_blocks (company_id, start_date, end_date) values (%L, ''2027-01-01'', ''2027-01-01'')', de_b));
  perform pg_temp.recusa('folga com profissional de B', format('insert into public.schedule_blocks (company_id, employee_id, start_date, end_date) values (%L, ''b0000000-0000-4000-8000-000000000005'', ''2027-01-01'', ''2027-01-01'')', de_a));
  perform pg_temp.recusa('vincular serviço em B', format('insert into public.employee_services (employee_id, service_id, company_id) values (''b0000000-0000-4000-8000-000000000005'', ''b0000000-0000-4000-8000-000000000004'', %L) on conflict do nothing', de_b));
  perform pg_temp.recusa('vincular serviço de B', format('insert into public.employee_services (employee_id, service_id, company_id) values (''a0000000-0000-4000-8000-000000000005'', ''b0000000-0000-4000-8000-000000000004'', %L)', de_a));
  perform pg_temp.recusa('vincular profissional de B', format('insert into public.employee_services (employee_id, service_id, company_id) values (''b0000000-0000-4000-8000-000000000005'', ''a0000000-0000-4000-8000-000000000004'', %L)', de_a));
  perform pg_temp.recusa('escolher serviço de B', 'select public.set_employee_services(''a0000000-0000-4000-8000-000000000005'', false, array[''b0000000-0000-4000-8000-000000000004'']::uuid[])');
  perform pg_temp.aceita('a lista anterior continua', 'select 1 from public.employee_services where service_id = ''a0000000-0000-4000-8000-000000000004''');
  perform pg_temp.recusa_regra('mudar serviços de profissional de B', 'P0002', 'select public.set_employee_services(''b0000000-0000-4000-8000-000000000005'', true, null)');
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
  foreach t in array array['public.users', 'public.companies', 'public.service_categories', 'public.services', 'public.employees', 'public.clients', 'public.appointments', 'public.schedule_blocks', 'public.employee_services', 'storage.objects'] loop
    perform pg_temp.recusa('visitante lê ' || t, format('select 1 from %s', t));
  end loop;
  perform pg_temp.recusa('visitante cria empresa', $q$insert into public.companies (company_name, slug, segment, team_size, service_type) values ('x', 'teste-isolamento-f', 'x', 'solo', 'fixed')$q$);
  perform pg_temp.recusa('visitante cria categoria', format('insert into public.service_categories (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('visitante cria serviço', format('insert into public.services (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('visitante cria profissional', format('insert into public.employees (company_id, name) values (%L, ''x'')', de_b));
  perform pg_temp.recusa('visitante cria cliente', format('insert into public.clients (company_id, name, phone) values (%L, ''x'', ''11777777777'')', de_b));
  perform pg_temp.recusa('visitante cria agendamento', format('insert into public.appointments (company_id, appointment_date, start_time, end_time) values (%L, ''2027-01-01'', ''09:00'', ''10:00'')', de_b));
  perform pg_temp.recusa('visitante cria folga', format('insert into public.schedule_blocks (company_id, start_date, end_date) values (%L, ''2027-01-01'', ''2027-01-01'')', de_b));
  perform pg_temp.recusa('visitante vincula serviço', format('insert into public.employee_services (employee_id, service_id, company_id) values (''b0000000-0000-4000-8000-000000000005'', ''b0000000-0000-4000-8000-000000000004'', %L) on conflict do nothing', de_b));
  perform pg_temp.recusa('visitante escolhe serviços', 'select public.set_employee_services(''b0000000-0000-4000-8000-000000000005'', true, null)');
  perform pg_temp.recusa('visitante envia imagem', format('insert into storage.objects (bucket_id, name) values (''company-assets'', %L)', de_b || '/x.jpg'));
end $$;

reset role;
select 'ISOLAMENTO OK' as resultado;
rollback;
