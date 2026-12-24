-- Estrutura e regras do Supabase real, exportadas em 22/12/2026, antes das migrations novas. Só para o teste local.
create table public.appointments ("appointment_date" date not null, "client_id" uuid, "company_id" uuid not null, "created_at" timestamp with time zone default now(), "employee_id" uuid, "end_time" time without time zone not null, "id" uuid not null default gen_random_uuid(), "notes" text, "reminder_option" text, "repeat_option" text, "start_time" time without time zone not null, "status" text not null default 'confirmed'::text, "total_price" numeric not null default 0.00, "updated_at" timestamp with time zone default now()); alter table public.appointments enable row level security;
create table public.clients ("active" boolean not null default true, "avatar_url" text, "birth_date" text, "company_id" uuid not null, "created_at" timestamp with time zone default now(), "email" text, "id" uuid not null default gen_random_uuid(), "name" text not null, "notes" text, "phone" text not null, "updated_at" timestamp with time zone not null default now()); alter table public.clients enable row level security;
create table public.companies ("address" text, "avatar_url" text, "city" text, "company_name" text not null, "created_at" timestamp with time zone default now(), "first_name" text, "id" uuid not null default gen_random_uuid(), "last_name" text, "onboarding_completed" boolean default false, "operating_hours" jsonb, "owner_id" uuid, "segment" text not null, "service_type" text not null, "slug" text not null, "specialization" text, "state" text, "team_size" text not null, "zip_code" text); alter table public.companies enable row level security;
create table public.employees ("active" boolean default true, "avatar_url" text, "company_id" uuid not null, "created_at" timestamp with time zone default now(), "email" text, "id" uuid not null default gen_random_uuid(), "name" text not null, "phone" text); alter table public.employees enable row level security;
create table public.service_categories ("company_id" uuid not null, "created_at" timestamp with time zone default now(), "id" uuid not null default gen_random_uuid(), "name" text not null); alter table public.service_categories enable row level security;
create table public.services ("active" boolean default true, "category_id" uuid, "color" text default '#189143'::text, "company_id" uuid not null, "cover_image_url" text, "created_at" timestamp with time zone default now(), "description" text, "duration_minutes" integer not null default 30, "id" uuid not null default gen_random_uuid(), "name" text not null, "price" numeric not null default 0.00, "updated_at" timestamp with time zone default now()); alter table public.services enable row level security;
create table public.users ("booking_color" text, "company_name" text, "cover_url" text, "email" text not null, "id" uuid not null, "logo_url" text, "name" text, "updated_at" timestamp with time zone not null default timezone('utc'::text, now())); alter table public.users enable row level security;
alter table public.appointments add constraint appointments_pkey PRIMARY KEY (id);
alter table public.clients add constraint clients_pkey PRIMARY KEY (id);
alter table public.companies add constraint companies_pkey PRIMARY KEY (id);
alter table public.employees add constraint employees_pkey PRIMARY KEY (id);
alter table public.service_categories add constraint service_categories_pkey PRIMARY KEY (id);
alter table public.services add constraint services_pkey PRIMARY KEY (id);
alter table public.users add constraint users_pkey PRIMARY KEY (id);
alter table public.companies add constraint companies_owner_id_key UNIQUE (owner_id);
alter table public.companies add constraint companies_slug_key UNIQUE (slug);
alter table public.appointments add constraint appointments_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE SET NULL;
alter table public.appointments add constraint appointments_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;
alter table public.appointments add constraint appointments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE SET NULL;
alter table public.clients add constraint clients_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;
alter table public.companies add constraint companies_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.employees add constraint employees_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;
alter table public.service_categories add constraint service_categories_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;
alter table public.services add constraint services_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.service_categories(id) ON DELETE SET NULL;
alter table public.services add constraint services_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;
alter table public.users add constraint users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX idx_appointments_company_date ON public.appointments USING btree (company_id, appointment_date);
CREATE INDEX idx_clients_company ON public.clients USING btree (company_id);
CREATE INDEX idx_clients_phone ON public.clients USING btree (phone);
CREATE UNIQUE INDEX idx_unique_active_client_phone ON public.clients USING btree (company_id, phone) WHERE active;
CREATE INDEX idx_companies_owner ON public.companies USING btree (owner_id);
CREATE INDEX idx_companies_slug ON public.companies USING btree (slug);
CREATE INDEX idx_employees_company ON public.employees USING btree (company_id);
CREATE INDEX idx_service_categories_company ON public.service_categories USING btree (company_id);
CREATE INDEX idx_services_company ON public.services USING btree (company_id);
insert into storage.buckets values ('company-assets','company-assets',true);
create policy "Dono gerencia agendamentos da empresa" on public.appointments for ALL to public using ((company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid()))));
create policy "Dono gerencia clientes da empresa" on public.clients for ALL to public using ((company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid()))));
create policy "Dono gerencia clientes da sua empresa" on public.clients for ALL to authenticated using ((company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid())))) with check ((company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid()))));
create policy "Dono gerencia sua empresa" on public.companies for ALL to public using ((auth.uid() = owner_id));
create policy "Leitura pública da empresa por slug" on public.companies for SELECT to public using (true);
create policy "Usuários gerenciam a própria empresa" on public.companies for ALL to public using ((auth.uid() = owner_id));
create policy "Dono gerencia funcionários da empresa" on public.employees for ALL to public using ((company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid()))));
create policy "Dono gerencia categorias da empresa" on public.service_categories for ALL to public using ((company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid()))));
create policy "Dono gerencia serviços da empresa" on public.services for ALL to public using ((company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid()))));
create policy "Usuários podem atualizar seus próprios dados" on public.users for UPDATE to public using ((auth.uid() = id));
create policy "Usuários podem ler seus próprios dados" on public.users for SELECT to public using ((auth.uid() = id));
create policy "Authenticated Company Delete" on storage.objects for DELETE to public using (((bucket_id = 'company-assets'::text) AND (auth.role() = 'authenticated'::text)));
create policy "Authenticated Company Update" on storage.objects for UPDATE to public using (((bucket_id = 'company-assets'::text) AND (auth.role() = 'authenticated'::text)));
create policy "Authenticated Company Upload" on storage.objects for INSERT to public with check (((bucket_id = 'company-assets'::text) AND (auth.role() = 'authenticated'::text)));
create policy "Public Access" on storage.objects for SELECT to public using ((bucket_id = 'company-assets'::text));
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;

-- Dados inventados, para conferir que nada se perde
insert into auth.users (id) values ('c0000000-0000-4000-8000-000000000001');
insert into public.users (id, email) values ('c0000000-0000-4000-8000-000000000001', 'c@teste.local');
insert into public.companies (id, owner_id, company_name, slug, segment, team_size, service_type) values ('c0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Empresa C', 'empresa-c', 'x', 'solo', 'fixed');
insert into public.service_categories (id, company_id, name) values ('c0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000002', 'c');
insert into public.services (company_id, category_id, name, price) values ('c0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000003', 's', 48.5);
insert into public.employees (company_id, name) values ('c0000000-0000-4000-8000-000000000002', 'e');
insert into public.clients (id, company_id, name, phone) values ('c0000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000002', 'k', '11999999999');
insert into public.appointments (company_id, client_id, appointment_date, start_time, end_time) values ('c0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000006', '2027-01-01', '09:00', '10:00');
insert into storage.objects (bucket_id, name) values ('company-assets', 'c0000000-0000-4000-8000-000000000002/services/1.jpg'), ('company-assets', 'antiga.jpg');
