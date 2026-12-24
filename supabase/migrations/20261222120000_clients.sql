-- Clientes por empresa. Pode rodar em banco novo ou em um que já tenha a tabela.
-- Depende de public.companies.

begin;

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  phone text not null,
  created_at timestamptz not null default now()
);

alter table public.clients add column if not exists email text;
alter table public.clients add column if not exists birth_date text;
alter table public.clients add column if not exists notes text;
alter table public.clients add column if not exists avatar_url text;
alter table public.clients add column if not exists active boolean not null default true;
alter table public.clients add column if not exists updated_at timestamptz not null default now();

-- O app grava o nascimento como texto DD/MM/AAAA; converte se a coluna existir como date
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'clients' and column_name = 'birth_date' and data_type = 'date'
  ) then
    alter table public.clients alter column birth_date type text using to_char(birth_date, 'DD/MM/YYYY');
  end if;
end $$;

-- Um índice antigo por texto poderia barrar a normalização abaixo; ele é recriado no fim
drop index if exists public.idx_unique_active_client_phone;

-- Telefone só com dígitos, sem o código do Brasil
update public.clients
set phone = regexp_replace(regexp_replace(phone, '\D', '', 'g'), '^55(\d{10,11})$', '\1')
where phone <> regexp_replace(regexp_replace(phone, '\D', '', 'g'), '^55(\d{10,11})$', '\1');

-- Duplicados precisam de decisão humana: para aqui e desfaz tudo
do $$
begin
  if exists (
    select 1 from public.clients where active group by company_id, phone having count(*) > 1
  ) then
    raise exception 'Há clientes ativos com o mesmo telefone na mesma empresa. Resolva os duplicados e rode de novo.';
  end if;
end $$;

create index if not exists idx_clients_company on public.clients (company_id);
create unique index idx_unique_active_client_phone on public.clients (company_id, phone) where active;

alter table public.clients enable row level security;

drop policy if exists "Acesso restrito ao dono do estabelecimento" on public.clients;
drop policy if exists "Dono gerencia clientes da sua empresa" on public.clients;
create policy "Dono gerencia clientes da sua empresa" on public.clients
  for all to authenticated
  using (company_id in (select id from public.companies where owner_id = auth.uid()))
  with check (company_id in (select id from public.companies where owner_id = auth.uid()));

commit;
