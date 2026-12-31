import { supabase } from '~/lib/supabase';
import { Appointment, AppointmentInput, AppointmentStatus, PaymentMethod, SeriesInput } from '~/models/appointment.model';

import { getCompanyId } from './currentCompany';

export const APPOINTMENT_COLUMNS =
  'id, client_id, employee_id, appointment_date, start_time, end_time, status, total_price, original_price, payment_method, notes, series_id, updated_at, source, created_at, expected_payment_method, client_name_given, client_notes, client_question, client_answer, link_canceled_at, clients(name), employees(name), appointment_services(service_id, name, price, duration_minutes)';
// O Supabase devolve no máximo 1000 linhas por vez
const PAGE = 1000;
const OPEN: AppointmentStatus[] = ['pending', 'confirmed'];

/** Códigos que o banco devolve quando uma regra recusa a gravação. */
export const APPOINTMENT_ERROR = {
  busy: 'AG001',
  employee: 'AG002',
  client: 'AG003',
  changed: 'AG004',
  hasFuture: 'AG005',
  service: 'AG006',
  serviceChanged: 'AG007',
  alreadySaved: 'AG008',
} as const;

export const hasErrorCode = (error: unknown, code: string): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === code;

/** Data ocupada, quando o banco recusa uma repetição. */
export const getBusyDate = (error: unknown): string | null =>
  typeof error === 'object' && error !== null && 'details' in error && typeof error.details === 'string'
    ? error.details
    : null;

class AppointmentChangedError extends Error {
  code = APPOINTMENT_ERROR.changed;
}

interface Filters {
  from?: string;
  to?: string;
  employeeId?: string;
  clientId?: string;
  seriesId?: string;
  onlyOpen?: boolean;
}

async function fetchPage({ from, to, employeeId, clientId, seriesId, onlyOpen }: Filters, companyId: string, start: number) {
  let query = supabase.from('appointments').select(APPOINTMENT_COLUMNS).eq('company_id', companyId);
  if (from) query = query.gte('appointment_date', from);
  if (to) query = query.lte('appointment_date', to);
  if (employeeId) query = query.eq('employee_id', employeeId);
  if (clientId) query = query.eq('client_id', clientId);
  if (seriesId) query = query.eq('series_id', seriesId);
  if (onlyOpen) query = query.in('status', OPEN);
  const { data, error } = await query
    .order('appointment_date', { ascending: true })
    .order('start_time', { ascending: true })
    .order('id', { ascending: true })
    .range(start, start + PAGE - 1);
  if (error) throw error;
  return data;
}

type Row = Awaited<ReturnType<typeof fetchPage>>[number];

export const toAppointment = ({ clients, employees, appointment_services, ...row }: Row): Appointment => ({
  ...row,
  status: row.status as AppointmentStatus,
  payment_method: row.payment_method as PaymentMethod | null,
  start_time: row.start_time.slice(0, 5),
  end_time: row.end_time.slice(0, 5),
  client_name: clients?.name ?? 'Cliente removido',
  employee_name: employees?.name ?? 'Sem profissional',
  services: appointment_services,
});

export const appointmentService = {
  /** Agendamentos em ordem de data e hora. */
  async fetchAppointments(filters: Filters): Promise<Appointment[]> {
    const companyId = await getCompanyId();
    const rows: Row[] = [];
    for (;;) {
      const page = await fetchPage(filters, companyId, rows.length);
      rows.push(...page);
      if (page.length < PAGE) return rows.map(toAppointment);
    }
  },

  /** Nulo quando não existe ou é de outra conta. */
  async fetchAppointment(id: string): Promise<Appointment | null> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase
      .from('appointments')
      .select(APPOINTMENT_COLUMNS)
      .eq('company_id', companyId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data && toAppointment(data);
  },

  /** Grava o agendamento e os serviços em uma operação só. O banco confere o horário de novo. */
  async save(input: AppointmentInput): Promise<string> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase.rpc('save_appointment', {
      p_id: input.id,
      p_company_id: companyId,
      p_client_id: input.clientId,
      p_employee_id: input.employeeId,
      p_date: input.date,
      p_start: input.startTime,
      p_service_ids: input.serviceIds,
      p_total: input.total,
      p_notes: input.notes,
      // O banco recusa horário ocupado de qualquer forma; a função só ainda pede o campo
      p_allow_conflict: false,
      p_updated_at: input.updatedAt,
      p_price: input.price,
      p_minutes: input.minutes,
    });
    if (error) throw error;
    return data;
  },

  /** Grava todas as datas ou nenhuma. */
  async saveSeries(input: SeriesInput): Promise<void> {
    const companyId = await getCompanyId();
    const { error } = await supabase.rpc('save_appointment_series', {
      p_series_id: input.seriesId,
      p_main_id: input.mainId,
      p_ids: input.items.map(({ id }) => id),
      p_dates: input.items.map(({ date }) => date),
      p_versions: input.items.map(({ updatedAt }) => updatedAt),
      p_company_id: companyId,
      p_client_id: input.clientId,
      p_employee_id: input.employeeId,
      p_start: input.startTime,
      p_service_ids: input.serviceIds,
      p_total: input.total,
      p_notes: input.notes,
      p_price: input.price,
      p_minutes: input.minutes,
    });
    if (error) throw error;
  },

  /** Cancela todos ou nenhum. */
  async cancelMany(appointments: Pick<Appointment, 'id' | 'updated_at'>[]): Promise<void> {
    const companyId = await getCompanyId();
    const { error } = await supabase.rpc('cancel_appointments', {
      p_company_id: companyId,
      p_ids: appointments.map(({ id }) => id),
      p_versions: appointments.map(({ updated_at }) => updated_at),
    });
    if (error) throw error;
  },

  /** Os próximos da mesma repetição, ainda em aberto. */
  async fetchFollowing({ id, series_id, appointment_date, start_time }: Appointment): Promise<Appointment[]> {
    if (!series_id) return [];
    const open = await appointmentService.fetchAppointments({ seriesId: series_id, from: appointment_date, onlyOpen: true });
    // Um que mudou sozinho pode ter vindo parar no mesmo dia
    return open.filter(
      (item) =>
        item.id !== id && (item.appointment_date > appointment_date || item.start_time >= start_time)
    );
  },

  /** Só muda se o agendamento ainda for o que estava na tela. */
  async changeStatus(options: {
    id: string;
    updatedAt: string;
    from: AppointmentStatus;
    to: AppointmentStatus;
    paymentMethod?: PaymentMethod | null;
    total?: number;
  }): Promise<void> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase
      .from('appointments')
      .update({
        status: options.to,
        payment_method: options.paymentMethod ?? null,
        updated_at: new Date().toISOString(),
        ...(options.total !== undefined && { total_price: options.total }),
      })
      .eq('id', options.id)
      .eq('company_id', companyId)
      .eq('status', options.from)
      .eq('updated_at', options.updatedAt)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new AppointmentChangedError('O agendamento mudou');
  },
};
