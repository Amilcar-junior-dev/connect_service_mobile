-- Configurações da empresa: contato, imagens, regras do link e folgas. Rode depois das anteriores.
-- Pode rodar mais de uma vez. Não apaga dados.

begin;

alter table public.companies
  add column if not exists about text,
  add column if not exists contact_email text,
  add column if not exists contact_phone text,
  add column if not exists instagram text,
  add column if not exists facebook text,
  add column if not exists logo_url text,
  add column if not exists cover_url text,
  add column if not exists primary_color text,
  add column if not exists booking_min_notice_minutes integer not null default 60 check (booking_min_notice_minutes >= 0),
  add column if not exists booking_window_days integer not null default 60 check (booking_window_days > 0),
  add column if not exists cancel_deadline_minutes integer not null default 120 check (cancel_deadline_minutes >= 0);

-- Horas nulas = dia inteiro. employee_id nulo = vale para a empresa toda.
create table if not exists public.schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  start_time time,
  end_time time,
  reason text,
  created_at timestamptz not null default now(),
  constraint schedule_blocks_dates check (end_date >= start_date),
  constraint schedule_blocks_times check (
    (start_time is null and end_time is null)
    or (start_time is not null and end_time is not null and end_time > start_time)
  )
);

create index if not exists idx_schedule_blocks_company_date on public.schedule_blocks (company_id, start_date);
alter table public.schedule_blocks enable row level security;

revoke all on public.schedule_blocks from anon;
grant select, insert, update, delete on public.schedule_blocks to authenticated, service_role;

drop policy if exists "Dono gerencia folgas da empresa" on public.schedule_blocks;
create policy "Dono gerencia folgas da empresa" on public.schedule_blocks
  for all to authenticated
  using (company_id in (select id from public.companies where owner_id = (select auth.uid())))
  with check (
    company_id in (select id from public.companies where owner_id = (select auth.uid()))
    and (employee_id is null or exists (
      select 1 from public.employees e
      where e.id = schedule_blocks.employee_id and e.company_id = schedule_blocks.company_id
    ))
  );

commit;
