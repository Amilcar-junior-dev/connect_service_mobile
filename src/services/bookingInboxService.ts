import { supabase } from '~/lib/supabase';
import { Appointment } from '~/models/appointment.model';

import { APPOINTMENT_COLUMNS, toAppointment } from './appointmentService';
import { getCompanyId } from './currentCompany';

export const INBOX_LIMIT = 50;

export interface InboxEntry {
  kind: 'created' | 'canceled';
  /** Quando o cliente marcou ou cancelou, pelo relógio do banco. */
  at: string;
  appointment: Appointment;
}

export interface Inbox {
  /** Do mais novo para o mais antigo. */
  entries: InboxEntry[];
  /** Até quando o dono já viu. */
  seenAt: string | null;
}

const toEntry = (appointment: Appointment): InboxEntry =>
  appointment.link_canceled_at
    ? { kind: 'canceled', at: appointment.link_canceled_at, appointment }
    : { kind: 'created', at: appointment.created_at ?? '', appointment };

/** O que chegou pela página de agendamento. */
export const bookingInboxService = {
  async fetchInbox(since: string): Promise<Inbox> {
    const companyId = await getCompanyId();
    const latest = (moment: 'created_at' | 'link_canceled_at') =>
      supabase
        .from('appointments')
        .select(APPOINTMENT_COLUMNS)
        .eq('company_id', companyId)
        .eq('source', 'link')
        .gte(moment, since)
        .order(moment, { ascending: false })
        .limit(INBOX_LIMIT);
    const [created, canceled, company] = await Promise.all([
      latest('created_at'),
      latest('link_canceled_at'),
      supabase.from('companies').select('booking_seen_at').eq('id', companyId).maybeSingle(),
    ]);
    const error = created.error ?? canceled.error ?? company.error;
    if (error) throw error;
    // Marcado e cancelado pelo cliente é um aviso só
    const byId = new Map([...(created.data ?? []), ...(canceled.data ?? [])].map((row) => [row.id, toEntry(toAppointment(row))]));
    return {
      // O banco devolve sempre no mesmo fuso e formato: o texto ordena como a data
      entries: [...byId.values()].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, INBOX_LIMIT),
      seenAt: company.data?.booking_seen_at ?? null,
    };
  },

  /** Vale para todos os aparelhos da conta, e nunca volta no tempo. */
  async markSeen(at: string): Promise<void> {
    const companyId = await getCompanyId();
    const { error } = await supabase
      .from('companies')
      .update({ booking_seen_at: at })
      .eq('id', companyId)
      .or(`booking_seen_at.is.null,booking_seen_at.lt."${at}"`);
    if (error) throw error;
  },
};
