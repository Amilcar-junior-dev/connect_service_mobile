-- Equipe: dono como profissional, serviços e horário de cada um. Rode depois das anteriores.
-- Pode rodar mais de uma vez. Não apaga dados.

begin;

update public.employees set active = true where active is null;

-- all_services: faz todos os serviços, inclusive os criados depois.
-- working_hours nulo: acompanha o horário da empresa.
alter table public.employees
  alter column active set default true,
  alter column active set not null,
  add column if not exists is_owner boolean not null default false,
  add column if not exists all_services boolean not null default true,
  add column if not exists working_hours jsonb;

create unique index if not exists idx_employees_one_owner on public.employees (company_id) where is_owner;

-- Lista de quem não faz todos os serviços
create table if not exists public.employee_services (
  employee_id uuid not null references public.employees(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  primary key (employee_id, service_id)
);

create index if not exists idx_employee_services_company on public.employee_services (company_id);
create index if not exists idx_employee_services_service on public.employee_services (service_id);
alter table public.employee_services enable row level security;

revoke all on public.employee_services from anon;
grant select, insert, update, delete on public.employee_services to authenticated, service_role;

drop policy if exists "Dono gerencia serviços da equipe" on public.employee_services;
create policy "Dono gerencia serviços da equipe" on public.employee_services
  for all to authenticated
  using (company_id in (select id from public.companies where owner_id = (select auth.uid())))
  with check (
    company_id in (select id from public.companies where owner_id = (select auth.uid()))
    and exists (
      select 1 from public.employees e
      where e.id = employee_services.employee_id and e.company_id = employee_services.company_id
    )
    and exists (
      select 1 from public.services s
      where s.id = employee_services.service_id and s.company_id = employee_services.company_id
    )
  );

-- Profissional só é desativado: o histórico de atendimentos depende dele
revoke delete on public.employees from authenticated;

-- Quem cria a empresa já entra na equipe
create or replace function public.add_owner_employee() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.employees (company_id, name, is_owner)
  values (
    new.id,
    coalesce(nullif(trim(concat_ws(' ', new.first_name, new.last_name)), ''), new.company_name),
    true
  )
  on conflict (company_id) where is_owner do nothing;
  return null;
end $$;

drop trigger if exists companies_add_owner_employee on public.companies;
create trigger companies_add_owner_employee after insert on public.companies
  for each row execute function public.add_owner_employee();

insert into public.employees (company_id, name, is_owner)
select id, coalesce(nullif(trim(concat_ws(' ', first_name, last_name)), ''), company_name), true
from public.companies
on conflict (company_id) where is_owner do nothing;

create or replace function public.keep_one_active_employee() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  -- Trava a empresa: dois aparelhos não desativam os dois últimos ao mesmo tempo
  perform 1 from public.companies where id = old.company_id for update;
  if not exists (
    select 1 from public.employees where company_id = old.company_id and id <> old.id and active
  ) then
    raise exception 'A empresa precisa de um profissional ativo' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists employees_keep_one_active on public.employees;
create trigger employees_keep_one_active before update of active on public.employees
  for each row when (old.active and not new.active) execute function public.keep_one_active_employee();

-- Troca a marca e a lista de uma vez só: se algo falhar, continua a lista anterior
create or replace function public.set_employee_services(p_employee_id uuid, p_all boolean, p_service_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare v_company uuid;
begin
  update public.employees set all_services = p_all where id = p_employee_id returning company_id into v_company;
  if v_company is null then raise exception 'Profissional não encontrado' using errcode = 'P0002'; end if;
  delete from public.employee_services where employee_id = p_employee_id;
  if p_all then return; end if;
  if coalesce(cardinality(p_service_ids), 0) = 0 then
    raise exception 'Escolha pelo menos um serviço' using errcode = '22023';
  end if;
  insert into public.employee_services (employee_id, service_id, company_id)
  select distinct p_employee_id, chosen, v_company from unnest(p_service_ids) as chosen;
end $$;

revoke all on function public.set_employee_services(uuid, boolean, uuid[]) from public, anon;
grant execute on function public.set_employee_services(uuid, boolean, uuid[]) to authenticated, service_role;

commit;
