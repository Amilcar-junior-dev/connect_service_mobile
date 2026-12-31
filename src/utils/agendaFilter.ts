import { Appointment, AppointmentStatus } from '~/models/appointment.model';

export type AppointmentOrigin = 'app' | 'link';

export const ORIGIN_LABELS: Record<AppointmentOrigin, string> = { app: 'Pelo app', link: 'Pelo link' };

export interface AgendaFilter {
  /** Vazio aceita todas. */
  statuses: AppointmentStatus[];
  origin: AppointmentOrigin | null;
}

/** O que foi salvo no aparelho por uma versão anterior não tem origem: veio do app. */
export const matchesFilter = ({ status, source = 'app' }: Appointment, { statuses, origin }: AgendaFilter): boolean =>
  (statuses.length === 0 || statuses.includes(status)) && (origin === null || source === origin);
