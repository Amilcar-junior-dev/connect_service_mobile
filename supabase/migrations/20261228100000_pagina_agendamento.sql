-- Página de agendamento: porta de entrada do visitante. Rode depois das anteriores.
-- Pode rodar mais de uma vez. Não apaga dados.
-- O visitante segue sem acesso às tabelas: só chama page_company, page_slots, page_book, page_booking e page_cancel.
-- Recusa volta como { ok: false, reason }, nunca como erro: um erro desfaria o registro da tentativa.

begin;

alter table public.companies
  add column if not exists booking_page_enabled boolean not null default false,
  add column if not exists booking_show_prices boolean not null default true,
  add column if not exists booking_choose_employee boolean not null default true,
  add column if not exists booking_email_field text not null default 'optional'
    check (booking_email_field in ('off', 'optional', 'required')),
  add column if not exists booking_birth_field text not null default 'off'
    check (booking_birth_field in ('off', 'optional', 'required')),
  add column if not exists booking_notes_field text not null default 'optional'
    check (booking_notes_field in ('off', 'optional', 'required')),
  add column if not exists booking_question_field text not null default 'off'
    check (booking_question_field in ('off', 'optional', 'required')),
  add column if not exists booking_question text check (char_length(booking_question) <= 80),
  add column if not exists booking_payment_methods text[] not null default array['pix', 'credit', 'cash']
    check (booking_payment_methods <@ array['pix', 'credit', 'debit', 'cash']),
  -- Até quando o dono já viu os avisos do sino
  add column if not exists booking_seen_at timestamptz;

alter table public.companies drop constraint if exists companies_booking_question_needed;
alter table public.companies add constraint companies_booking_question_needed
  check (booking_question_field = 'off' or coalesce(btrim(booking_question), '') <> '');

alter table public.appointments
  add column if not exists source text not null default 'app' check (source in ('app', 'link')),
  -- Resumo do código do cliente. O código só existe no link dele
  add column if not exists manage_hash text unique,
  -- O que o cliente pretende usar. payment_method é o que foi pago
  add column if not exists expected_payment_method text
    check (expected_payment_method in ('pix', 'credit', 'debit', 'cash')),
  add column if not exists client_name_given text check (char_length(client_name_given) <= 80),
  add column if not exists client_notes text check (char_length(client_notes) <= 300),
  add column if not exists client_question text check (char_length(client_question) <= 80),
  add column if not exists client_answer text check (char_length(client_answer) <= 200),
  add column if not exists link_canceled_at timestamptz;

create index if not exists idx_appointments_link_created on public.appointments (company_id, created_at)
  where source = 'link';
create index if not exists idx_appointments_link_canceled on public.appointments (company_id, link_canceled_at)
  where link_canceled_at is not null;

create table if not exists public.booking_attempts (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_booking_attempts_ip on public.booking_attempts (company_id, ip_hash, created_at);
create index if not exists idx_booking_attempts_created on public.booking_attempts (created_at);
-- Sem nenhuma regra de acesso: só as funções daqui leem e gravam
alter table public.booking_attempts enable row level security;
revoke all on public.booking_attempts from anon, authenticated;

-- Cancelamento do cliente desfeito no app deixa de aparecer como cancelado
create or replace function public.clear_link_cancellation() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.link_canceled_at := null;
  return new;
end $$;
drop trigger if exists appointments_clear_link_cancellation on public.appointments;
create trigger appointments_clear_link_cancellation before update of status on public.appointments
  for each row when (new.status <> 'canceled' and new.link_canceled_at is not null)
  execute function public.clear_link_cancellation();

-- A mesma função de 20261224100000_equipe.sql, com trava mais leve: a página segura a empresa ao gravar a tentativa,
-- e a trava antiga faria a página e a desativação de um profissional esperarem uma pela outra
create or replace function public.keep_one_active_employee() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.companies where id = old.company_id for no key update;
  if not exists (
    select 1 from public.employees where company_id = old.company_id and id <> old.id and active
  ) then
    raise exception 'A empresa precisa de um profissional ativo' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ---------- Funções auxiliares: ninguém de fora executa ----------

create or replace function public.page_now() returns timestamp
language sql stable set search_path = '' as $$ select now() at time zone 'America/Sao_Paulo' $$;

-- Uma linha só, sem espaços sobrando, caracteres de controle nem invisíveis
create or replace function public.page_clean(p_text text) returns text
language sql immutable set search_path = '' as $$
  select nullif(btrim(regexp_replace(
    regexp_replace(p_text, '[\u00AD\u115F\u1160\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\u3164\uFEFF\uFFA0]', '', 'g'),
    '[[:cntrl:][:space:]\u00A0]+', ' ', 'g')), '')
$$;

create or replace function public.page_is_birth_date(p_text text) returns boolean
language plpgsql stable set search_path = '' as $$
declare v_parts integer[];
begin
  if p_text !~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$' then return false; end if;
  v_parts := string_to_array(p_text, '/')::integer[];
  return v_parts[3] >= 1900 and make_date(v_parts[3], v_parts[2], v_parts[1]) <= public.page_now()::date;
exception when datetime_field_overflow then return false;
end $$;

-- Início e fim em minutos. Nulo se faltar algo ou não for número: o dia conta como fechado
create or replace function public.page_range(p_value jsonb) returns integer[]
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_value) = 'object' and (
    select bool_and(coalesce(jsonb_typeof(p_value -> field) = 'number' and p_value ->> field ~ '^[0-9]{1,2}$', false))
    from unnest(array['startHours', 'startMinutes', 'endHours', 'endMinutes']) as field
  ) then array[
    (p_value ->> 'startHours')::integer * 60 + (p_value ->> 'startMinutes')::integer,
    (p_value ->> 'endHours')::integer * 60 + (p_value ->> 'endMinutes')::integer
  ] end
$$;

-- Expediente do dia: início, fim e intervalo. Nulo = fechado. As mesmas regras de src/utils/employeeHours.ts
create or replace function public.page_day_hours(p_company jsonb, p_own jsonb, p_date date) returns integer[]
language plpgsql immutable set search_path = '' as $$
declare
  v_key text := (array['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo'])[extract(isodow from p_date)];
  v_company integer[] := public.page_range(p_company -> v_key);
  v_own integer[];
  v_break integer[];
  v_start integer;
  v_end integer;
begin
  if v_company is null or (p_company -> v_key -> 'active') is distinct from 'true'::jsonb then return null; end if;
  if p_own is null or jsonb_typeof(p_own) = 'null' then
    v_break := public.page_range(p_company -> v_key -> 'break');
    return array[v_company[1], v_company[2], v_break[1], v_break[2]];
  end if;
  v_own := public.page_range(p_own -> v_key);
  if v_own is null or (p_own -> v_key -> 'active') is distinct from 'true'::jsonb then return null; end if;
  v_break := public.page_range(p_own -> v_key -> 'break');
  v_start := greatest(v_own[1], v_company[1]);
  v_end := least(v_own[2], v_company[2]);
  -- Intervalo que ficou na ponta do expediente deixa de ser intervalo
  if v_break[1] <= v_start then
    v_start := greatest(v_start, v_break[2]);
    v_break := null;
  elsif v_break[2] >= v_end then
    v_end := least(v_end, v_break[1]);
    v_break := null;
  end if;
  if v_start >= v_end then return null; end if;
  return array[v_start, v_end, v_break[1], v_break[2]];
end $$;

-- Inícios livres do profissional no dia, de 15 em 15 minutos: a mesma regra do app, mais antecedência e agenda aberta.
-- is_shown: os que a página oferece, de 30 em 30 e o primeiro depois de atendimento, intervalo ou folga.
create or replace function public.page_free_starts(p_employee_id uuid, p_date date, p_minutes integer)
returns table (minute integer, is_shown boolean) language plpgsql stable set search_path = '' as $$
declare
  v_company public.companies;
  v_hours integer[];
  v_earliest timestamp;
begin
  select c.* into v_company from public.companies c join public.employees e on e.company_id = c.id
  where e.id = p_employee_id;
  if p_date is null or not isfinite(p_date)
    or p_date - public.page_now()::date not between 0 and v_company.booking_window_days then return; end if;
  select public.page_day_hours(v_company.operating_hours, e.working_hours, p_date) into v_hours
  from public.employees e where e.id = p_employee_id;
  if v_hours is null then return; end if;
  v_earliest := public.page_now() + make_interval(mins => v_company.booking_min_notice_minutes);

  return query
  with busy as (
    select v_hours[3] as starts, v_hours[4] as ends where v_hours[3] is not null
    union all
    select coalesce(extract(epoch from b.start_time) / 60, 0)::integer, coalesce(extract(epoch from b.end_time) / 60, 1440)::integer
    from public.schedule_blocks b
    where b.company_id = v_company.id and (b.employee_id is null or b.employee_id = p_employee_id)
      and p_date between b.start_date and b.end_date
    union all
    select (extract(epoch from a.start_time) / 60)::integer, (extract(epoch from a.end_time) / 60)::integer
    from public.appointments a
    where a.employee_id = p_employee_id and a.appointment_date = p_date
      and a.status in ('pending', 'confirmed', 'completed')
  ), free as (
    select m from generate_series(v_hours[1], least(v_hours[2] - p_minutes, 1439 - p_minutes), 15) as m
    where not exists (select 1 from busy where busy.starts < m + p_minutes and busy.ends > m)
  ), marked as (
    select m, (m - v_hours[1]) % 30 = 0 or lag(m) over (order by m) is distinct from m - 15 as shown from free
  )
  select marked.m, marked.shown from marked
  where p_date + make_interval(mins => marked.m) >= v_earliest;
end $$;

-- Profissionais ativos que fazem todos os serviços
create or replace function public.page_able_employees(p_company_id uuid, p_service_ids uuid[]) returns setof uuid
language sql stable set search_path = '' as $$
  select e.id from public.employees e
  where e.company_id = p_company_id and e.active and (e.all_services or not exists (
    select 1 from unnest(p_service_ids) as needed
    where not exists (
      select 1 from public.employee_services l where l.employee_id = e.id and l.service_id = needed
    )
  ))
$$;

-- Soma de preço e duração. Sem linha se algum serviço não pode ser marcado
create or replace function public.page_services_total(p_company_id uuid, p_service_ids uuid[])
returns table (price numeric, minutes integer) language sql stable set search_path = '' as $$
  select sum(s.price), sum(s.duration_minutes)::integer from public.services s
  where s.company_id = p_company_id and s.id = any(p_service_ids) and s.active and s.duration_minutes > 0
  having count(*) = cardinality(p_service_ids)
$$;

create or replace function public.page_contact(p_company public.companies) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'name', p_company.company_name, 'about', p_company.about,
    'phone', p_company.contact_phone, 'email', p_company.contact_email,
    'address', p_company.address, 'city', p_company.city, 'state', p_company.state, 'zip_code', p_company.zip_code,
    'instagram', p_company.instagram, 'facebook', p_company.facebook,
    'logo_url', p_company.logo_url, 'cover_url', p_company.cover_url, 'primary_color', p_company.primary_color)
$$;

-- O que o dono do link pode ver. Nunca nome, telefone ou e-mail do cliente, nem a nota do estabelecimento
create or replace function public.page_describe(p_appointment_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'company', public.page_contact(c) || jsonb_build_object(
      'slug', case when c.booking_page_enabled then c.slug end),
    'status', case
      when a.status = 'canceled' then 'canceled'
      when a.status in ('pending', 'confirmed') and x.starts_at > public.page_now() then 'active'
      else 'past' end,
    'date', a.appointment_date,
    'start', to_char(a.start_time, 'HH24:MI'), 'end', to_char(a.end_time, 'HH24:MI'),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('name', i.name, 'minutes', i.duration_minutes,
        'price', case when c.booking_show_prices then i.price end) order by i.name, i.id)
      from public.appointment_services i where i.appointment_id = a.id), '[]'),
    'total', case when c.booking_show_prices then a.total_price end,
    'payment_method', a.expected_payment_method,
    'employee', case when c.booking_choose_employee then e.name end,
    'cancel_until', x.cancel_until,
    'can_cancel', a.status in ('pending', 'confirmed') and x.starts_at > public.page_now()
      and public.page_now() <= x.cancel_until)
  from public.appointments a
  join public.companies c on c.id = a.company_id
  left join public.employees e on e.id = a.employee_id
  cross join lateral (
    select a.appointment_date + a.start_time as starts_at,
      a.appointment_date + a.start_time - make_interval(mins => c.cancel_deadline_minutes) as cancel_until
  ) x
  where a.id = p_appointment_id
$$;

create or replace function public.page_hash(p_text text) returns text
language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(p_text, 'UTF8')), 'hex') $$;

-- Conexão de quem chamou, resumida. Nulo se o Supabase não informar.
-- Só o cabeçalho que a Cloudflare escreve: o visitante pode inventar o x-forwarded-for.
-- IPv6 conta pelo bloco /64: uma casa só tem endereços de sobra para trocar a cada envio.
create or replace function public.page_ip_hash(p_company_id uuid) returns text
language plpgsql stable set search_path = '' as $$
declare v_ip inet;
begin
  v_ip := nullif(current_setting('request.headers', true), '')::jsonb ->> 'cf-connecting-ip';
  if family(v_ip) = 6 then v_ip := network(set_masklen(v_ip, 64)); end if;
  return public.page_hash(p_company_id || '|' || v_ip);
exception when invalid_text_representation then return null;
end $$;

-- ---------- Funções da página ----------

create or replace function public.page_company(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_company public.companies;
begin
  select * into v_company from public.companies where slug = lower(btrim(p_slug)) and booking_page_enabled;
  if v_company.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return (
    with visible as (
      select s.*, cat.name as category from public.services s
      left join public.service_categories cat on cat.id = s.category_id
      where s.company_id = v_company.id and s.active and s.duration_minutes > 0
        and exists (select 1 from public.page_able_employees(v_company.id, array[s.id]))
    )
    select jsonb_build_object(
      'ok', true,
      'today', public.page_now()::date,
      'company', public.page_contact(v_company) || jsonb_build_object('slug', v_company.slug),
      'rules', jsonb_build_object(
        'min_notice_minutes', v_company.booking_min_notice_minutes,
        'window_days', v_company.booking_window_days,
        'cancel_deadline_minutes', v_company.cancel_deadline_minutes,
        'show_prices', v_company.booking_show_prices,
        'choose_employee', v_company.booking_choose_employee,
        'email', v_company.booking_email_field,
        'birth_date', v_company.booking_birth_field,
        'notes', v_company.booking_notes_field,
        'answer', v_company.booking_question_field,
        'question', case when v_company.booking_question_field <> 'off' then v_company.booking_question end,
        'payment_methods', to_jsonb(v_company.booking_payment_methods)),
      'services', coalesce((
        select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'description', v.description,
          'category', v.category, 'minutes', v.duration_minutes, 'image_url', v.cover_image_url,
          'price', case when v_company.booking_show_prices then v.price end) order by v.category nulls last, v.name, v.id)
        from visible v), '[]'),
      -- Sem a escolha, só o que cada um faz: o site precisa saber quais serviços combinam
      'employees', coalesce((
        select jsonb_agg(
          case when v_company.booking_choose_employee
            then jsonb_build_object('id', e.id, 'name', e.name, 'image_url', e.avatar_url) else '{}' end
          || jsonb_build_object('services', coalesce((
            select jsonb_agg(v.id order by v.id) from visible v
            where e.all_services or exists (
              select 1 from public.employee_services l where l.employee_id = e.id and l.service_id = v.id
            )), '[]'))
          order by e.created_at, e.id)
        from public.employees e where e.company_id = v_company.id and e.active), '[]'))
  );
end $$;

create or replace function public.page_slots(
  p_slug text, p_service_ids uuid[], p_employee_id uuid, p_from date, p_days integer
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_company public.companies;
  v_services uuid[];
  v_minutes integer;
  v_able uuid[];
begin
  select * into v_company from public.companies where slug = lower(btrim(p_slug)) and booking_page_enabled;
  if v_company.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_from is null or not isfinite(p_from) or p_days is null or p_days not between 1 and 31
    or coalesce(cardinality(p_service_ids), 0) not between 1 and 20 then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  select array_agg(distinct s) into v_services from unnest(p_service_ids) s;
  select t.minutes into v_minutes from public.page_services_total(v_company.id, v_services) t;
  if v_minutes is null then return jsonb_build_object('ok', false, 'reason', 'service_unavailable'); end if;
  select array_agg(able) into v_able from public.page_able_employees(v_company.id, v_services) able
  where p_employee_id is null or (able = p_employee_id and v_company.booking_choose_employee);
  if v_able is null then return jsonb_build_object('ok', false, 'reason', 'employee_unavailable'); end if;

  return jsonb_build_object('ok', true, 'days', coalesce((
    select jsonb_agg(jsonb_build_object('date', d.day, 'times', d.times) order by d.day) from (
      select day.value as day,
        jsonb_agg(distinct to_char(make_interval(mins => f.minute), 'HH24:MI')) as times
      from (
        select t.today + i as value from (select public.page_now()::date as today) t
        cross join lateral generate_series(greatest(0, p_from - t.today),
          least(v_company.booking_window_days, p_from - t.today + p_days - 1)) i
      ) day
      cross join unnest(v_able) as able
      cross join lateral public.page_free_starts(able, day.value, v_minutes) f
      where f.is_shown group by day.value
    ) d), '[]'));
end $$;

create or replace function public.page_book(
  p_slug text, p_code text, p_service_ids uuid[], p_employee_id uuid, p_date date, p_start time,
  p_name text, p_phone text, p_email text, p_birth_date text, p_notes text, p_answer text,
  p_payment_method text, p_price numeric, p_minutes integer
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_company public.companies;
  v_hash text;
  v_saved public.appointments;
  v_ip text;
  v_services uuid[];
  v_name text := public.page_clean(p_name);
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_email text;
  v_birth text;
  v_notes text;
  v_answer text;
  v_payment text;
  v_errors text[] := '{}';
  v_price numeric;
  v_minutes integer;
  v_start integer := extract(epoch from p_start) / 60;
  v_client public.clients;
  v_client_id uuid;
  v_candidates uuid[];
  v_candidate uuid;
  v_id uuid;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9_-]{43}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  v_hash := public.page_hash(p_code);
  select * into v_company from public.companies where slug = lower(btrim(p_slug));
  if v_company.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;

  -- Uma marcação pela página por vez em cada empresa: dois envios juntos não passam pelos limites nem se repetem
  perform pg_advisory_xact_lock(hashtextextended('page_book:' || v_company.id, 0));

  -- O envio anterior pode ter sido gravado sem a resposta chegar: vale mesmo com a página já desligada
  select * into v_saved from public.appointments where manage_hash = v_hash;
  if v_saved.id is not null then
    if v_saved.company_id <> v_company.id then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
    return jsonb_build_object('ok', true, 'already', true, 'booking', public.page_describe(v_saved.id));
  end if;

  -- Lida de novo: pode ter mudado durante a espera
  select * into v_company from public.companies where id = v_company.id;
  if v_company.booking_page_enabled is not true then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  delete from public.booking_attempts where id in (
    select id from public.booking_attempts where created_at < now() - interval '24 hours' for update skip locked
  );
  v_ip := public.page_ip_hash(v_company.id);
  if (select count(*) from public.booking_attempts
      where company_id = v_company.id and ip_hash = v_ip and created_at > now() - interval '1 hour') >= 20
    -- Só o que foi gravado: contar tentativas deixaria qualquer um bloquear a página para todos
    or (select count(*) from public.appointments
      where company_id = v_company.id and source = 'link' and created_at > now() - interval '1 hour') >= 60 then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;
  if v_ip is not null then
    insert into public.booking_attempts (company_id, ip_hash) values (v_company.id, v_ip);
  end if;

  -- Campos. O desligado é ignorado, mesmo preenchido
  if v_name is null or v_name !~ '[[:alpha:]]' or char_length(v_name) not between 2 and 80 then v_errors := v_errors || 'name'::text; end if;
  v_phone := regexp_replace(v_phone, '^55([0-9]{10,11})$', '\1');
  if v_phone !~ '^[1-9]{2}[0-9]{8,9}$' then v_errors := v_errors || 'phone'::text; end if;
  if v_company.booking_email_field <> 'off' then v_email := public.page_clean(p_email); end if;
  if (v_email is null and v_company.booking_email_field = 'required') or char_length(v_email) > 254
    -- A mesma regra do cadastro no app: um e-mail recusado lá impediria o dono de salvar o cliente
    or v_email !~ '^(?!\.)(?!.*\.\.)[A-Za-z0-9_''+.-]*[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$' then
    v_errors := v_errors || 'email'::text;
  end if;
  if v_company.booking_birth_field <> 'off' then v_birth := public.page_clean(p_birth_date); end if;
  if (v_birth is null and v_company.booking_birth_field = 'required') or not public.page_is_birth_date(v_birth) then
    v_errors := v_errors || 'birth_date'::text;
  end if;
  if v_company.booking_notes_field <> 'off' then v_notes := public.page_clean(p_notes); end if;
  if (v_notes is null and v_company.booking_notes_field = 'required') or char_length(v_notes) > 300 then
    v_errors := v_errors || 'notes'::text;
  end if;
  if v_company.booking_question_field <> 'off' then v_answer := public.page_clean(p_answer); end if;
  if (v_answer is null and v_company.booking_question_field = 'required') or char_length(v_answer) > 200 then
    v_errors := v_errors || 'answer'::text;
  end if;
  if cardinality(v_company.booking_payment_methods) > 0 then
    v_payment := p_payment_method;
    if v_payment is null or v_payment <> all(v_company.booking_payment_methods) then
      v_errors := v_errors || 'payment_method'::text;
    end if;
  end if;
  if cardinality(v_errors) > 0 then
    return jsonb_build_object('ok', false, 'reason', 'fields', 'fields', to_jsonb(v_errors));
  end if;

  if coalesce(cardinality(p_service_ids), 0) not between 1 and 20 then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  select array_agg(distinct s) into v_services from unnest(p_service_ids) s;
  select t.price, t.minutes into v_price, v_minutes from public.page_services_total(v_company.id, v_services) t;
  if v_minutes is null then return jsonb_build_object('ok', false, 'reason', 'service_unavailable'); end if;
  if p_minutes is distinct from v_minutes
    or (v_company.booking_show_prices and round(p_price, 2) is distinct from v_price) then
    return jsonb_build_object('ok', false, 'reason', 'changed', 'minutes', v_minutes,
      'price', case when v_company.booking_show_prices then v_price end);
  end if;

  -- Sem preferência: quem tem menos atendimentos no dia e, no empate, o cadastrado há mais tempo
  select array_agg(e.id order by (
    select count(*) from public.appointments a
    where a.employee_id = e.id and a.appointment_date = p_date and a.status in ('pending', 'confirmed', 'completed')
  ), e.created_at, e.id) into v_candidates
  from public.employees e
  where e.id in (select public.page_able_employees(v_company.id, v_services))
    and (p_employee_id is null or (e.id = p_employee_id and v_company.booking_choose_employee));
  if v_candidates is null then return jsonb_build_object('ok', false, 'reason', 'employee_unavailable'); end if;

  -- Qualquer período livre vale, mesmo que a página já não mostre esse horário
  select array_agg(c.id order by c.position) into v_candidates
  from unnest(v_candidates) with ordinality as c(id, position)
  where date_trunc('minute', p_start::interval) = p_start::interval
    and exists (select 1 from public.page_free_starts(c.id, p_date, v_minutes) f where f.minute = v_start);
  if v_candidates is null then return jsonb_build_object('ok', false, 'reason', 'slot_taken'); end if;

  -- Só depois do horário livre: antes, um horário impossível revelaria a agenda de um telefone sem marcar nada
  select * into v_client from public.clients where company_id = v_company.id and phone = v_phone and active;
  if v_client.id is not null and (
    -- Os que o dono marcou não contam: cliente fixo com repetição também usa a página
    (select count(*) from public.appointments a
      where a.client_id = v_client.id and a.source = 'link' and a.status in ('pending', 'confirmed')
        and a.appointment_date + a.start_time > public.page_now()) >= 3
    -- A mesma resposta do limite: outra revelaria os horários de alguém pelo telefone
    or exists (select 1 from public.appointments a
      where a.client_id = v_client.id and a.appointment_date = p_date and a.status in ('pending', 'confirmed', 'completed')
        and extract(epoch from a.start_time) / 60 < v_start + v_minutes and extract(epoch from a.end_time) / 60 > v_start)
  ) then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;

  foreach v_candidate in array v_candidates loop
    begin
      v_client_id := v_client.id;
      if v_client_id is null then
        insert into public.clients (company_id, name, phone, email, birth_date)
        values (v_company.id, v_name, v_phone, v_email, v_birth) returning id into v_client_id;
      end if;
      v_id := public.save_appointment(null, v_company.id, v_client_id, v_candidate, p_date, p_start,
        v_services, null, null, false, null, v_price, v_minutes);
      update public.appointments set
        source = 'link', manage_hash = v_hash, expected_payment_method = v_payment, client_notes = v_notes,
        client_name_given = case when lower(v_client.name) <> lower(v_name) then v_name end,
        client_question = case when v_answer is not null then v_company.booking_question end, client_answer = v_answer
      where id = v_id;
      -- Só completa o que está vazio, e sem contar ao visitante
      update public.clients set
        email = coalesce(nullif(btrim(email), ''), v_email),
        birth_date = coalesce(nullif(btrim(birth_date), ''), v_birth), updated_at = now()
      where id = v_client.id and ((nullif(btrim(email), '') is null and v_email is not null)
        or (nullif(btrim(birth_date), '') is null and v_birth is not null));
      return jsonb_build_object('ok', true, 'already', false, 'booking', public.page_describe(v_id));
    exception
      when sqlstate 'AG001' then null;
      when sqlstate 'AG002' then
        if p_employee_id is not null then
          return jsonb_build_object('ok', false, 'reason', 'employee_unavailable');
        end if;
      when sqlstate 'AG006' then return jsonb_build_object('ok', false, 'reason', 'service_unavailable');
      -- Mudou neste instante: tentar de novo mostra a situação atual
      when sqlstate 'AG003' or sqlstate 'AG007' or unique_violation or foreign_key_violation or deadlock_detected then
        return jsonb_build_object('ok', false, 'reason', 'retry');
    end;
  end loop;
  return jsonb_build_object('ok', false, 'reason', 'slot_taken');
end $$;

create or replace function public.page_booking(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.appointments where manage_hash = public.page_hash(p_code);
  if v_id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'booking', public.page_describe(v_id));
end $$;

create or replace function public.page_cancel(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_saved public.appointments;
  v_booking jsonb;
begin
  select * into v_saved from public.appointments where manage_hash = public.page_hash(p_code) for update;
  if v_saved.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_booking := public.page_describe(v_saved.id);
  if v_booking ->> 'status' = 'canceled' then return jsonb_build_object('ok', true, 'booking', v_booking); end if;
  if v_booking ->> 'status' = 'past' then
    return jsonb_build_object('ok', false, 'reason', 'closed', 'booking', v_booking);
  end if;
  if not (v_booking ->> 'can_cancel')::boolean then
    return jsonb_build_object('ok', false, 'reason', 'too_late', 'booking', v_booking);
  end if;
  update public.appointments
  set status = 'canceled', payment_method = null, link_canceled_at = now(), updated_at = clock_timestamp()
  where id = v_saved.id;
  return jsonb_build_object('ok', true, 'booking', public.page_describe(v_saved.id));
end $$;

-- O Supabase libera funções novas para todos: fecha todas e abre só as cinco da página
do $$
declare v_function regprocedure;
begin
  for v_function in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and (p.proname like 'page\_%' or p.proname = 'clear_link_cancellation')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', v_function);
  end loop;
end $$;
grant execute on function public.page_company(text) to anon;
grant execute on function public.page_slots(text, uuid[], uuid, date, integer) to anon;
grant execute on function public.page_book(text, text, uuid[], uuid, date, time, text, text, text, text, text, text, text, numeric, integer) to anon;
grant execute on function public.page_booking(text) to anon;
grant execute on function public.page_cancel(text) to anon;

commit;
