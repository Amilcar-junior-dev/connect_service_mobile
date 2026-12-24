-- Empresa, categorias, serviços e equipe. Reproduz as tabelas criadas pelo painel do Supabase.
-- Pode rodar em banco novo ou no atual, mais de uma vez. Não apaga dados.

begin;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users(id) on delete cascade,
  company_name text not null,
  slug text not null unique,
  segment text not null,
  team_size text not null,
  service_type text not null,
  first_name text,
  last_name text,
  specialization text,
  avatar_url text,
  zip_code text,
  city text,
  state text,
  address text,
  operating_hours jsonb,
  onboarding_completed boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.service_categories (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  category_id uuid references public.service_categories(id) on delete set null,
  name text not null,
  description text,
  price numeric(10, 2) not null default 0.00,
  duration_minutes integer not null default 30,
  color text default '#189143',
  cover_image_url text,
  active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  avatar_url text,
  active boolean default true,
  created_at timestamptz default now()
);

create index if not exists idx_service_categories_company on public.service_categories (company_id);
create index if not exists idx_services_company on public.services (company_id);
create index if not exists idx_employees_company on public.employees (company_id);

alter table public.companies enable row level security;
alter table public.service_categories enable row level security;
alter table public.services enable row level security;
alter table public.employees enable row level security;

-- Projetos novos do Supabase não liberam tabelas para o app sem estes comandos. Visitante não acessa nada.
revoke all on public.companies, public.service_categories, public.services, public.employees from anon;
grant select, insert, update, delete on public.companies, public.service_categories, public.services, public.employees
  to authenticated, service_role;

-- A leitura pública expunha nome, endereço e horários de todas as empresas.
-- A página de agendamento usará uma função própria, só com o necessário.
drop policy if exists "Leitura pública da empresa por slug" on public.companies;
drop policy if exists "Usuários gerenciam a própria empresa" on public.companies;
drop policy if exists "Dono gerencia sua empresa" on public.companies;
create policy "Dono gerencia sua empresa" on public.companies
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Dono gerencia categorias da empresa" on public.service_categories;
create policy "Dono gerencia categorias da empresa" on public.service_categories
  for all to authenticated
  using (company_id in (select id from public.companies where owner_id = (select auth.uid())))
  with check (company_id in (select id from public.companies where owner_id = (select auth.uid())));

-- A categoria precisa ser da mesma empresa do serviço. Se já houver mistura, para aqui e desfaz tudo
do $$
begin
  if exists (
    select 1 from public.services s join public.service_categories c on c.id = s.category_id
    where c.company_id <> s.company_id
  ) then
    raise exception 'Há serviços com categoria de outra empresa. Corrija e rode de novo.';
  end if;
end $$;

drop policy if exists "Dono gerencia serviços da empresa" on public.services;
create policy "Dono gerencia serviços da empresa" on public.services
  for all to authenticated
  using (company_id in (select id from public.companies where owner_id = (select auth.uid())))
  with check (
    company_id in (select id from public.companies where owner_id = (select auth.uid()))
    and (category_id is null or exists (
      select 1 from public.service_categories c
      where c.id = services.category_id and c.company_id = services.company_id
    ))
  );

drop policy if exists "Dono gerencia funcionários da empresa" on public.employees;
create policy "Dono gerencia funcionários da empresa" on public.employees
  for all to authenticated
  using (company_id in (select id from public.companies where owner_id = (select auth.uid())))
  with check (company_id in (select id from public.companies where owner_id = (select auth.uid())));

commit;
