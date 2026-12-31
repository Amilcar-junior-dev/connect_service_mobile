-- Agendamentos: serviços do dia da marcação, encaixe, pagamento e travas. Rode depois das anteriores.
-- Pode rodar mais de uma vez. Não apaga dados.
-- Códigos de erro lidos pelo app: AG001 horário ocupado, AG002 profissional indisponível, AG003 cliente indisponível,
-- AG004 agendamento mudou, AG005 há agendamentos futuros, AG006 serviço indisponível,
-- AG007 preço ou duração do serviço mudou,
-- AG008 o envio anterior já tinha sido gravado, com outros dados.

begin;

alter table public.appointments
  add column if not exists original_price numeric(10, 2),
  add column if not exists allow_conflict boolean not null default false,
  add column if not exists payment_method text;

update public.appointments set original_price = total_price where original_price is null;
alter table public.appointments
  alter column original_price set default 0,
  alter column original_price set not null;

-- not valid: vale para o que for gravado daqui em diante, sem recusar linhas antigas
alter table public.appointments
  drop constraint if exists appointments_status_check,
  drop constraint if exists appointments_payment_check,
  drop constraint if exists appointments_times_check,
  drop constraint if exists appointments_price_check;
alter table public.appointments
  add constraint appointments_status_check
    check (status in ('pending', 'confirmed', 'completed', 'canceled', 'no_show')) not valid,
  add constraint appointments_payment_check
    check (payment_method in ('pix', 'cash', 'credit', 'debit')) not valid,
  add constraint appointments_times_check check (end_time > start_time) not valid,
  add constraint appointments_price_check check (total_price >= 0 and original_price >= 0) not valid;

create index if not exists idx_appointments_employee_date on public.appointments (employee_id, appointment_date);
create index if not exists idx_appointments_client_date on public.appointments (client_id, appointment_date);

-- Cópia do serviço no dia da marcação: mudar o preço depois não altera o agendamento
create table if not exists public.appointment_services (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes >= 0)
);

create unique index if not exists idx_appointment_services_once
  on public.appointment_services (appointment_id, service_id);
create index if not exists idx_appointment_services_company on public.appointment_services (company_id);
create index if not exists idx_appointment_services_service on public.appointment_services (service_id);
alter table public.appointment_services enable row level security;

revoke all on public.appointment_services from anon;
grant select, insert, update, delete on public.appointment_services to authenticated, service_role;

drop policy if exists "Dono gerencia serviços dos agendamentos" on public.appointment_services;
create policy "Dono gerencia serviços dos agendamentos" on public.appointment_services
  for all to authenticated
  using (company_id in (select id from public.companies where owner_id = (select auth.uid())))
  with check (
    company_id in (select id from public.companies where owner_id = (select auth.uid()))
    and exists (
      select 1 from public.appointments a
      where a.id = appointment_services.appointment_id and a.company_id = appointment_services.company_id
    )
    and (service_id is null or exists (
      select 1 from public.services s
      where s.id = appointment_services.service_id and s.company_id = appointment_services.company_id
    ))
  );

-- O app só cancela agendamentos e só desativa clientes: o histórico depende deles
revoke delete on public.appointments, public.clients from authenticated;

-- Horário ocupado, profissional e cliente disponíveis. Linhas de outra empresa ficam para a regra de acesso recusar
create or replace function public.check_appointment_slot() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  v_active boolean;
  v_starts_holding boolean := tg_op = 'INSERT';
  v_moved boolean := tg_op = 'INSERT';
  v_new_employee boolean := tg_op = 'INSERT';
  v_new_client boolean := tg_op = 'INSERT';
  v_new_day boolean := tg_op = 'INSERT';
begin
  if tg_op = 'INSERT' and new.employee_id is null then
    raise exception 'Escolha o profissional' using errcode = 'AG002';
  end if;
  -- Cancelado e falta não ocupam horário
  if new.status not in ('pending', 'confirmed', 'completed') then
    -- O encaixe confirmado antes não vale para quando a situação for desfeita
    new.allow_conflict := false;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    v_starts_holding := old.status not in ('pending', 'confirmed', 'completed');
    v_new_employee := new.employee_id is distinct from old.employee_id;
    v_new_client := new.client_id is distinct from old.client_id;
    v_new_day := (new.appointment_date, new.start_time) is distinct from (old.appointment_date, old.start_time);
    v_moved := v_new_employee or (new.appointment_date, new.start_time, new.end_time)
      is distinct from (old.appointment_date, old.start_time, old.end_time);
  end if;

  if v_moved or v_starts_holding then
    -- Trava o profissional: dois aparelhos não marcam o mesmo horário
    select active into v_active from public.employees where id = new.employee_id for update;
    if (v_new_employee or v_new_day or v_starts_holding) and v_active = false then
      raise exception 'O profissional está desativado' using errcode = 'AG002';
    end if;
    if not new.allow_conflict and exists (
      select 1 from public.appointments a
      where a.employee_id = new.employee_id and a.appointment_date = new.appointment_date and a.id <> new.id
        and a.status in ('pending', 'confirmed', 'completed')
        and a.start_time < new.end_time and a.end_time > new.start_time
    ) then
      raise exception 'O horário está ocupado' using errcode = 'AG001';
    end if;
  end if;

  if v_new_client or v_new_day or v_starts_holding then
    v_active := null;
    select active into v_active from public.clients where id = new.client_id for update;
    if v_active = false then raise exception 'O cliente foi excluído' using errcode = 'AG003'; end if;
  end if;
  return new;
end $$;

drop trigger if exists appointments_check_slot on public.appointments;
create trigger appointments_check_slot
  before insert or update of employee_id, client_id, appointment_date, start_time, end_time, status on public.appointments
  for each row execute function public.check_appointment_slot();

-- Quem tem agendamento futuro em aberto não pode ser desativado. Vale para profissional e cliente
create or replace function public.keep_with_future_appointments() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (
    select 1 from public.appointments a
    where (case when tg_table_name = 'employees' then a.employee_id else a.client_id end) = old.id
      and a.status in ('pending', 'confirmed')
      and a.appointment_date + a.end_time > (now() at time zone 'America/Sao_Paulo')
  ) then
    raise exception 'Há agendamentos futuros' using errcode = 'AG005';
  end if;
  return new;
end $$;

drop trigger if exists employees_keep_with_appointments on public.employees;
create trigger employees_keep_with_appointments before update of active on public.employees
  for each row when (old.active and not new.active) execute function public.keep_with_future_appointments();

drop trigger if exists clients_keep_with_appointments on public.clients;
create trigger clients_keep_with_appointments before update of active on public.clients
  for each row when (old.active and not new.active) execute function public.keep_with_future_appointments();

-- Grava o agendamento e os serviços de uma vez. p_total nulo usa a soma dos serviços.
-- p_updated_at: versão que estava na tela ao editar. Nulo cria com o p_id do app: repetir o mesmo envio
-- devolve o que já foi gravado, e nunca altera.
-- p_price e p_minutes: soma mostrada na tela. Se os serviços mudaram, nada é gravado.
create or replace function public.save_appointment(
  p_id uuid, p_company_id uuid, p_client_id uuid, p_employee_id uuid, p_date date, p_start time,
  p_service_ids uuid[], p_total numeric, p_notes text, p_allow_conflict boolean,
  p_updated_at timestamptz default null, p_price numeric default null, p_minutes integer default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_old public.appointments;
  v_id uuid := p_id;
  v_price numeric;
  v_minutes integer;
  v_end interval;
  v_added uuid[];
  v_to_check uuid[];
begin
  if coalesce(cardinality(p_service_ids), 0) = 0 then
    raise exception 'Escolha pelo menos um serviço' using errcode = '22023';
  end if;
  if p_client_id is null then raise exception 'Escolha o cliente' using errcode = '22023'; end if;
  if p_id is not null then
    select * into v_old from public.appointments where id = p_id and company_id = p_company_id for update;
    if v_old.id is not null and p_updated_at is null then
      if v_old.status in ('pending', 'confirmed')
        and (v_old.client_id, v_old.employee_id, v_old.appointment_date, v_old.start_time, v_old.notes, v_old.total_price)
          is not distinct from (p_client_id, p_employee_id, p_date, p_start, p_notes, coalesce(p_total, v_old.original_price))
        and round(coalesce(p_price, v_old.original_price), 2) = v_old.original_price
        and coalesce(p_start::interval + make_interval(mins => p_minutes) = v_old.end_time::interval, true)
        and (select array_agg(i.service_id order by i.service_id) from public.appointment_services i where i.appointment_id = p_id)
          is not distinct from (select array_agg(distinct chosen order by chosen) from unnest(p_service_ids) as chosen)
      then
        return p_id;
      end if;
      raise exception 'O envio anterior já foi gravado' using errcode = 'AG008';
    end if;
    if (v_old.id is null and p_updated_at is not null) or v_old.status not in ('pending', 'confirmed')
      or v_old.updated_at <> p_updated_at then
      raise exception 'O agendamento mudou' using errcode = 'AG004';
    end if;
  end if;

  -- Serviço que já estava marcado mantém preço e duração daquele dia
  select array_agg(distinct chosen) into v_added from unnest(p_service_ids) as chosen
  where not exists (
    select 1 from public.appointment_services i where i.appointment_id = p_id and i.service_id = chosen
  );
  if exists (
    select 1 from unnest(v_added) as added
    where not exists (select 1 from public.services s where s.id = added and s.company_id = p_company_id and s.active)
  ) then
    raise exception 'Serviço indisponível' using errcode = 'AG006';
  end if;

  -- Profissional novo precisa fazer tudo; o mesmo, só o que foi acrescentado
  v_to_check := case when v_old.employee_id = p_employee_id then v_added else p_service_ids end;
  if not exists (
    select 1 from public.employees e
    where e.id = p_employee_id and e.company_id = p_company_id and (e.all_services or not exists (
      select 1 from unnest(v_to_check) as needed
      where not exists (
        select 1 from public.employee_services l where l.employee_id = e.id and l.service_id = needed
      )
    ))
  ) then
    raise exception 'O profissional não faz todos os serviços' using errcode = 'AG002';
  end if;

  select sum(price), sum(duration_minutes) into v_price, v_minutes from (
    select price, duration_minutes from public.appointment_services
    where appointment_id = p_id and service_id = any(p_service_ids)
    union all
    select price, duration_minutes from public.services where id = any(v_added)
  ) chosen;
  if v_price <> round(p_price, 2) or v_minutes <> p_minutes then
    raise exception 'Um serviço mudou' using errcode = 'AG007';
  end if;
  v_end := p_start::interval + make_interval(mins => v_minutes);
  if v_minutes <= 0 or v_end >= interval '24 hours' then
    raise exception 'O atendimento precisa terminar no mesmo dia' using errcode = '22023';
  end if;

  if v_old.id is null then
    insert into public.appointments (id, company_id, client_id, employee_id, appointment_date, start_time, end_time,
      total_price, original_price, notes, allow_conflict)
    values (coalesce(p_id, gen_random_uuid()), p_company_id, p_client_id, p_employee_id, p_date, p_start, v_end::time,
      coalesce(p_total, v_price), v_price, p_notes, coalesce(p_allow_conflict, false))
    returning id into v_id;
  else
    update public.appointments set
      client_id = p_client_id, employee_id = p_employee_id, appointment_date = p_date,
      start_time = p_start, end_time = v_end::time,
      total_price = coalesce(p_total, v_price), original_price = v_price, notes = p_notes,
      -- Encaixe já confirmado continua valendo enquanto o horário não muda
      allow_conflict = coalesce(p_allow_conflict, false) or (v_old.allow_conflict
        and (v_old.employee_id, v_old.appointment_date, v_old.start_time, v_old.end_time)
          is not distinct from (p_employee_id, p_date, p_start, v_end::time)),
      updated_at = now()
    where id = p_id;
    delete from public.appointment_services
    where appointment_id = p_id and (service_id is null or service_id <> all(p_service_ids));
  end if;

  insert into public.appointment_services (appointment_id, company_id, service_id, name, price, duration_minutes)
  select v_id, p_company_id, s.id, s.name, s.price, s.duration_minutes
  from public.services s where s.id = any(v_added);
  return v_id;
end $$;

revoke all on function public.save_appointment(uuid, uuid, uuid, uuid, date, time, uuid[], numeric, text, boolean, timestamptz, numeric, integer)
  from public, anon;
grant execute on function public.save_appointment(uuid, uuid, uuid, uuid, date, time, uuid[], numeric, text, boolean, timestamptz, numeric, integer)
  to authenticated, service_role;

commit;
