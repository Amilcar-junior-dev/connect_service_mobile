-- Repetição de agendamentos. Rode depois das anteriores. Pode rodar mais de uma vez. Não apaga dados.
-- Usa os mesmos códigos de erro de save_appointment. Em AG001, o detalhe do erro traz a data ocupada.

begin;

alter table public.appointments add column if not exists series_id uuid;
create index if not exists idx_appointments_series on public.appointments (series_id, appointment_date)
  where series_id is not null;

-- Grava várias datas de uma repetição, ou nenhuma. Versão nula cria; preenchida altera a que estava na tela.
-- p_main_id: agendamento aberto na tela. Só ele e os novos conferem preço e duração mostrados: os outros da
-- repetição mantêm a cópia dos próprios serviços.
-- As datas são gravadas na ordem recebida.
create or replace function public.save_appointment_series(
  p_series_id uuid, p_main_id uuid, p_ids uuid[], p_dates date[], p_versions timestamptz[],
  p_company_id uuid, p_client_id uuid, p_employee_id uuid, p_start time, p_service_ids uuid[],
  p_total numeric, p_notes text, p_price numeric, p_minutes integer
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_count integer := coalesce(cardinality(p_ids), 0);
  v_checked boolean;
begin
  if p_series_id is null or v_count not between 1 and 60 or cardinality(p_dates) is distinct from v_count
    or cardinality(p_versions) is distinct from v_count or array_position(p_ids, null) is not null then
    raise exception 'Datas da repetição inválidas' using errcode = '22023';
  end if;
  -- Mesma ordem em todo aparelho: mudanças simultâneas esperam em vez de travar uma à outra
  perform 1 from public.appointments where id = any(p_ids) and company_id = p_company_id order by id for update;
  -- Envio anterior já gravado com mais datas: só a resposta se perdeu, e estas não podem sobrar sem aviso
  if p_main_id is null and exists (
    select 1 from public.appointments
    where series_id = p_series_id and company_id = p_company_id and not id = any(p_ids)
  ) then
    raise exception 'Esta repetição já foi gravada com outras datas' using errcode = 'AG008';
  end if;
  for i in 1..v_count loop
    v_checked := p_versions[i] is null or p_ids[i] is not distinct from p_main_id;
    begin
      perform public.save_appointment(p_ids[i], p_company_id, p_client_id, p_employee_id, p_dates[i], p_start,
        p_service_ids, p_total, p_notes, false, p_versions[i],
        case when v_checked then p_price end, case when v_checked then p_minutes end);
    exception when sqlstate 'AG001' then
      raise exception 'O horário está ocupado' using errcode = 'AG001', detail = p_dates[i]::text;
    end;
    if p_versions[i] is null then
      update public.appointments set series_id = p_series_id where id = p_ids[i] and series_id is null;
    end if;
  end loop;
end $$;

-- Cancela todos, ou nenhum se algum mudou desde que apareceu na tela
create or replace function public.cancel_appointments(p_company_id uuid, p_ids uuid[], p_versions timestamptz[])
returns void language plpgsql security invoker set search_path = '' as $$
declare v_count integer;
begin
  -- Mesma ordem em todo aparelho: mudanças simultâneas esperam em vez de travar uma à outra
  perform 1 from public.appointments where id = any(p_ids) and company_id = p_company_id order by id for update;
  update public.appointments a set status = 'canceled', payment_method = null, updated_at = now()
  from unnest(p_ids, p_versions) as seen(id, version)
  where a.id = seen.id and a.company_id = p_company_id and a.updated_at = seen.version
    and a.status in ('pending', 'confirmed');
  get diagnostics v_count = row_count;
  if v_count = 0 or v_count <> cardinality(p_ids) then
    raise exception 'O agendamento mudou' using errcode = 'AG004';
  end if;
end $$;

revoke all on function public.save_appointment_series(uuid, uuid, uuid[], date[], timestamptz[], uuid, uuid, uuid, time, uuid[], numeric, text, numeric, integer)
  from public, anon;
grant execute on function public.save_appointment_series(uuid, uuid, uuid[], date[], timestamptz[], uuid, uuid, uuid, time, uuid[], numeric, text, numeric, integer)
  to authenticated, service_role;
revoke all on function public.cancel_appointments(uuid, uuid[], timestamptz[]) from public, anon;
grant execute on function public.cancel_appointments(uuid, uuid[], timestamptz[]) to authenticated, service_role;

commit;
