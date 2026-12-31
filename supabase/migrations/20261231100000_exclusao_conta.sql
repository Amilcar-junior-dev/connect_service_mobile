-- Exclusão de conta com 30 dias para desistir. Specs: .sdd/features/conta/
-- Pode rodar mais de uma vez.
begin;

create table if not exists public.account_deletions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  purge_at timestamptz not null default now() + interval '30 days',
  -- Preenchido quando a limpeza começa: daí em diante não dá mais para desistir
  purging_at timestamptz,
  -- Como a página estava, para voltar igual se o dono desistir
  page_was_enabled boolean not null default false
);
create index if not exists idx_account_deletions_purge_at on public.account_deletions (purge_at);
-- Sem regra de acesso: ninguém lê nem grava direto, só pelas funções abaixo
alter table public.account_deletions enable row level security;
revoke all on public.account_deletions from anon, authenticated;

-- Volátil de propósito: enxerga a exclusão gravada enquanto o comando esperava
create or replace function public.account_is_closing() returns boolean
language sql volatile security definer set search_path = '' as $$
  select exists (select 1 from public.account_deletions where user_id = auth.uid())
$$;

-- Com a exclusão pedida, o dono só lê
do $$
declare
  t text;
  livre constant text := '(not public.account_is_closing())';
begin
  foreach t in array array['public.companies', 'public.service_categories', 'public.services', 'public.employees',
    'public.employee_services', 'public.clients', 'public.appointments', 'public.appointment_services',
    'public.schedule_blocks', 'storage.objects'] loop
    execute format('drop policy if exists "Conta em exclusão não cria" on %s', t);
    execute format('drop policy if exists "Conta em exclusão não altera" on %s', t);
    execute format('drop policy if exists "Conta em exclusão não apaga" on %s', t);
    execute format('create policy "Conta em exclusão não cria" on %s as restrictive for insert to authenticated with check %s', t, livre);
    execute format('create policy "Conta em exclusão não altera" on %s as restrictive for update to authenticated using %s with check %s', t, livre, livre);
    execute format('create policy "Conta em exclusão não apaga" on %s as restrictive for delete to authenticated using %s', t, livre);
  end loop;
end $$;

/** Atendimentos que o pedido de exclusão cancela. */
create or replace function public.account_future_appointments() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.appointments a join public.companies c on c.id = a.company_id
  where c.owner_id = auth.uid() and a.status in ('pending', 'confirmed')
    and a.appointment_date + a.start_time > public.page_now()
$$;

/** Dia em que a conta será apagada. Nulo quando não há pedido. */
create or replace function public.account_purge_date() returns timestamptz
language sql stable security definer set search_path = '' as $$
  select purge_at from public.account_deletions where user_id = auth.uid()
$$;

create or replace function public.request_account_deletion() returns timestamptz
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_company uuid;
  v_enabled boolean;
  v_purge timestamptz;
begin
  if v_user is null then raise exception 'Entre na conta' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('account:' || v_user, 0));
  select purge_at into v_purge from public.account_deletions where user_id = v_user;
  if v_purge is not null then return v_purge; end if;

  select id into v_company from public.companies where owner_id = v_user;
  if v_company is not null then
    -- Espera a marcação em andamento pela página (mesma trava de page_book) e pelo app. Inclui os concluídos:
    -- outro aparelho pode estar desfazendo a conclusão
    perform pg_advisory_xact_lock(hashtextextended('page_book:' || v_company, 0));
    perform 1 from public.appointments where company_id = v_company
      and appointment_date >= public.page_now()::date order by id for update;
    perform 1 from public.employees where company_id = v_company order by id for update;
    select booking_page_enabled into v_enabled from public.companies where id = v_company for update;
    update public.companies set booking_page_enabled = false where id = v_company;
    update public.appointments set status = 'canceled', updated_at = now()
    where company_id = v_company and status in ('pending', 'confirmed')
      and appointment_date + start_time > public.page_now();
  end if;

  insert into public.account_deletions (user_id, page_was_enabled) values (v_user, coalesce(v_enabled, false))
  returning purge_at into v_purge;
  return v_purge;
end $$;

create or replace function public.cancel_account_deletion() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_enabled boolean;
begin
  if v_user is null then raise exception 'Entre na conta' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('account:' || v_user, 0));
  delete from public.account_deletions where user_id = v_user and purging_at is null
  returning page_was_enabled into v_enabled;
  if found then
    update public.companies set booking_page_enabled = v_enabled where owner_id = v_user;
  elsif exists (select 1 from public.account_deletions where user_id = v_user) then
    raise exception 'A conta já está sendo apagada' using errcode = 'CT001';
  end if;
end $$;

/** Só para a limpeza diária: reserva as contas vencidas. As que falharam voltam depois de uma hora. */
create or replace function public.claim_account_purges(p_limit integer default 20)
returns table (user_id uuid, company_id uuid)
language sql volatile security definer set search_path = '' as $$
  with claimed as (
    update public.account_deletions d set purging_at = now()
    where d.user_id in (
      select v.user_id from public.account_deletions v
      where v.purge_at <= now() and (v.purging_at is null or v.purging_at < now() - interval '1 hour')
      order by v.purge_at limit p_limit for update skip locked
    )
    returning d.user_id
  )
  select claimed.user_id, c.id from claimed left join public.companies c on c.owner_id = claimed.user_id
$$;

revoke all on function public.account_is_closing(), public.account_future_appointments(), public.account_purge_date(),
  public.request_account_deletion(), public.cancel_account_deletion(), public.claim_account_purges(integer)
  from public, anon, authenticated;
grant execute on function public.account_is_closing(), public.account_future_appointments(), public.account_purge_date(),
  public.request_account_deletion(), public.cancel_account_deletion() to authenticated;
grant execute on function public.claim_account_purges(integer) to service_role;

commit;
