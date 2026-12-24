-- Horário ocupado não aceita encaixe: é preciso remarcar ou cancelar antes. Rode depois das anteriores.
-- Pode rodar mais de uma vez. Não apaga dados: encaixes já feitos continuam na agenda.
-- appointments.allow_conflict e p_allow_conflict deixam de ter efeito.

begin;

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
    if exists (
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

commit;
