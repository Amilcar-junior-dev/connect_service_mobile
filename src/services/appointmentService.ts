import { supabase } from '~/lib/supabase';
import { Appointment, AppointmentInput, AppointmentStatus, PaymentMethod } from '~/models/appointment.model';

import { getCompanyId } from './currentCompany';

const COLUMNS =
  'id, client_id, employee_id, appointment_date, start_time, end_time, status, total_price, original_price, payment_method, notes, updated_at, clients(name), employees(name), appointment_services(service_id, name, price, duration_minutes)';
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

class AppointmentChangedError extends Error {
  code = APPOINTMENT_ERROR.changed;
}

interface Filters {
  from?: string;
  to?: string;
  employeeId?: string;
  clientId?: string;
  onlyOpen?: boolean;
}

async function fetchPage({ from, to, employeeId, clientId, onlyOpen }: Filters, companyId: string, start: number) {
  let query = supabase.from('appointments').select(COLUMNS).eq('company_id', companyId);
  if (from) query = query.gte('appointment_date', from);
  if (to) query = query.lte('appointment_date', to);
  if (employeeId) query = query.eq('employee_id', employeeId);
  if (clientId) query = query.eq('client_id', clientId);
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

const toAppointment = ({ clients, employees, appointment_services, ...row }: Row): Appointment => ({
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
      .select(COLUMNS)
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
