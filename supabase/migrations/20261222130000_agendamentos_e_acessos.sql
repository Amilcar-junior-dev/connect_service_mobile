-- Agendamentos, arquivos e regras de acesso que sobraram. Rode depois de clients.
-- Pode rodar em banco novo ou no atual, mais de uma vez. Não apaga dados nem imagens.

begin;

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  employee_id uuid references public.employees(id) on delete set null,
  appointment_date date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'confirmed',
  total_price numeric(10, 2) not null default 0.00,
  notes text,
  repeat_option text,
  reminder_option text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_appointments_company_date on public.appointments (company_id, appointment_date);
alter table public.appointments enable row level security;

revoke all on public.appointments, public.clients, public.users from anon;
revoke insert, delete on public.users from authenticated; -- a linha nasce pelo gatilho do cadastro
grant select, insert, update, delete on public.appointments, public.clients to authenticated, service_role;
grant select, update on public.users to authenticated;
grant select, insert, update, delete on public.users to service_role;

-- Cliente e profissional precisam ser da mesma empresa do agendamento. Se já houver mistura, desfaz tudo
do $$
begin
  if exists (
    select 1 from public.appointments a
    left join public.clients c on c.id = a.client_id
    left join public.employees e on e.id = a.employee_id
    where c.company_id <> a.company_id or e.company_id <> a.company_id
  ) then
    raise exception 'Há agendamentos com cliente ou profissional de outra empresa. Corrija e rode de novo.';
  end if;
end $$;

drop policy if exists "Dono gerencia agendamentos da empresa" on public.appointments;
create policy "Dono gerencia agendamentos da empresa" on public.appointments
  for all to authenticated
  using (company_id in (select id from public.companies where owner_id = (select auth.uid())))
  with check (
    company_id in (select id from public.companies where owner_id = (select auth.uid()))
    and (client_id is null or exists (
      select 1 from public.clients c where c.id = appointments.client_id and c.company_id = appointments.company_id
    ))
    and (employee_id is null or exists (
      select 1 from public.employees e where e.id = appointments.employee_id and e.company_id = appointments.company_id
    ))
  );

-- Regra repetida: vale "Dono gerencia clientes da sua empresa"
drop policy if exists "Dono gerencia clientes da empresa" on public.clients;

drop policy if exists "Usuários podem ler seus próprios dados" on public.users;
create policy "Usuários podem ler seus próprios dados" on public.users
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "Usuários podem atualizar seus próprios dados" on public.users;
create policy "Usuários podem atualizar seus próprios dados" on public.users
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Arquivos: antes, qualquer conta podia apagar ou trocar imagens de outra, e qualquer pessoa podia listá-las.
-- Agora cada dono só mexe na pasta da própria empresa. As imagens seguem abrindo pelo endereço público.
insert into storage.buckets (id, name, public) values ('company-assets', 'company-assets', true)
on conflict (id) do nothing;

drop policy if exists "Public Access" on storage.objects;
drop policy if exists "Authenticated Company Upload" on storage.objects;
drop policy if exists "Authenticated Company Update" on storage.objects;
drop policy if exists "Authenticated Company Delete" on storage.objects;
drop policy if exists "Dono gerencia arquivos da empresa" on storage.objects;
create policy "Dono gerencia arquivos da empresa" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'company-assets'
    and (storage.foldername(objects.name))[1] in (
      select c.id::text from public.companies c where c.owner_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'company-assets'
    and (storage.foldername(objects.name))[1] in (
      select c.id::text from public.companies c where c.owner_id = (select auth.uid())
    )
  );

commit;
