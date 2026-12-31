-- Respostas reais das cinco funções da página, usadas pelos testes do site. Roda depois do cenário de pagina.sql.
-- Agora: 07/01/2030 (segunda) às 14:20.
update public.companies set about = 'Corte e barba com hora marcada.', address = 'Rua das Flores, 120', city = 'São Paulo', state = 'SP',
  instagram = '@navalha', primary_color = '#8f2d2a', contact_email = 'contato@teste.local', booking_payment_methods = '{pix,credit,cash}'
where slug = 'navalha';
create temp table respostas (ordem serial, nome text, valor jsonb);
create function pg_temp.guarda(nome text, valor jsonb) returns void language sql as $$ insert into pg_temp.respostas (nome, valor) values ($1, $2) $$;
create function pg_temp.horarios(servicos text, profissional text, de text, dias int) returns jsonb language sql as $$
  select pg_temp.visita(format('public.page_slots(''navalha'', %L, %L, %L, %s)', servicos, profissional, de, dias)) $$;

select pg_temp.guarda('company', pg_temp.visita('public.page_company(''navalha'')')) \g /dev/null
select pg_temp.guarda('company_not_found', pg_temp.visita('public.page_company(''nao-existe'')')) \g /dev/null
select pg_temp.guarda('slots', pg_temp.horarios('{c0000000-0000-4000-8000-000000000001}', null, '2030-01-07', 8)) \g /dev/null
select pg_temp.guarda('slots_none', pg_temp.horarios('{c0000000-0000-4000-8000-000000000001}', null, '2030-01-13', 1)) \g /dev/null
select pg_temp.guarda('slots_employee_unavailable', pg_temp.horarios('{c0000000-0000-4000-8000-000000000002}', 'e0000000-0000-4000-8000-000000000002', '2030-01-07', 8)) \g /dev/null
select pg_temp.guarda('slots_service_unavailable', pg_temp.horarios('{c0000000-0000-4000-8000-000000000004}', null, '2030-01-07', 8)) \g /dev/null

select pg_temp.guarda('book', pg_temp.marcar('r1')) \g /dev/null
select pg_temp.guarda('book_already', pg_temp.marcar('r1')) \g /dev/null
select pg_temp.guarda('book_slot_taken', pg_temp.marcar('r2', '{"telefone": "11955550143"}')) \g /dev/null
select pg_temp.guarda('book_changed', pg_temp.marcar('r3', '{"preco": 40, "hora": "11:00"}')) \g /dev/null
select pg_temp.guarda('book_fields', pg_temp.marcar('r4', '{"nome": "", "telefone": "1"}')) \g /dev/null
select pg_temp.guarda('book_service_unavailable', pg_temp.marcar('r5', '{"servicos": ["c0000000-0000-4000-8000-000000000004"]}')) \g /dev/null
select pg_temp.guarda('book_employee_unavailable', pg_temp.marcar('r6', '{"servicos": ["c0000000-0000-4000-8000-000000000003"], "preco": 150, "minutos": 90}')) \g /dev/null
select pg_temp.guarda('book_invalid', pg_temp.visita('public.page_book(''navalha'', ''curto'', null, null, null, null, null, null, null, null, null, null, null, null, null)')) \g /dev/null
select pg_temp.marcar('r7', '{"hora": "11:00"}'), pg_temp.marcar('r8', '{"hora": "14:00"}') \g /dev/null
select pg_temp.guarda('book_limit', pg_temp.marcar('r9', '{"hora": "15:00"}')) \g /dev/null

select pg_temp.guarda('booking', pg_temp.visita(format('public.page_booking(%L)', pg_temp.codigo('r1')))) \g /dev/null
select pg_temp.guarda('booking_not_found', pg_temp.visita(format('public.page_booking(%L)', pg_temp.codigo('nada')))) \g /dev/null
select set_config('teste.agora', '2030-01-08 09:30', true) \g /dev/null
select pg_temp.guarda('booking_after_deadline', pg_temp.visita(format('public.page_booking(%L)', pg_temp.codigo('r1')))) \g /dev/null
select pg_temp.guarda('cancel_too_late', pg_temp.visita(format('public.page_cancel(%L)', pg_temp.codigo('r1')))) \g /dev/null
select set_config('teste.agora', '2030-01-08 10:01', true) \g /dev/null
select pg_temp.guarda('booking_past', pg_temp.visita(format('public.page_booking(%L)', pg_temp.codigo('r1')))) \g /dev/null
select pg_temp.guarda('cancel_closed', pg_temp.visita(format('public.page_cancel(%L)', pg_temp.codigo('r1')))) \g /dev/null
select set_config('teste.agora', '2030-01-07 14:20', true) \g /dev/null
select pg_temp.guarda('cancel', pg_temp.visita(format('public.page_cancel(%L)', pg_temp.codigo('r1')))) \g /dev/null

update public.companies set booking_show_prices = false, booking_choose_employee = false, booking_payment_methods = '{}', booking_email_field = 'off',
  booking_notes_field = 'off', booking_question_field = 'required', booking_question = 'Máquina ou tesoura?', booking_birth_field = 'required' where slug = 'navalha';
select pg_temp.guarda('company_closed_options', pg_temp.visita('public.page_company(''navalha'')')) \g /dev/null

select jsonb_pretty(jsonb_object_agg(nome, valor)) from pg_temp.respostas;
rollback;
