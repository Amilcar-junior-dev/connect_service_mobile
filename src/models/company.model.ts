import { PaymentMethod } from './appointment.model';

// type, e não interface, para o TypeScript aceitar como JSON do banco
export type TimeRange = {
  startHours: number;
  startMinutes: number;
  endHours: number;
  endMinutes: number;
};

export type DayHours = TimeRange & {
  active: boolean;
  /** Intervalo. Ausente em registros antigos. */
  break?: TimeRange | null;
};

/** Horários por dia, com as chaves "segunda" a "domingo". */
export type WeekHours = Record<string, DayHours>;

export interface BookingRules {
  booking_min_notice_minutes: number;
  booking_window_days: number;
  cancel_deadline_minutes: number;
}

export type FieldMode = 'off' | 'optional' | 'required';

/** O que a página de agendamento mostra e pergunta. */
export interface PageSettings {
  booking_show_prices: boolean;
  booking_choose_employee: boolean;
  booking_email_field: FieldMode;
  booking_birth_field: FieldMode;
  booking_notes_field: FieldMode;
  booking_question_field: FieldMode;
  booking_question: string | null;
  booking_payment_methods: PaymentMethod[];
}

export interface PageStatus {
  booking_page_enabled: boolean;
}

export interface CompanyProfile {
  company_name: string;
  slug: string;
  about: string | null;
  contact_email: string | null;
  /** Só dígitos. */
  contact_phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  instagram: string | null;
  facebook: string | null;
  primary_color: string | null;
  logo_url: string | null;
  cover_url: string | null;
  /** Foto do dono. O logo da empresa é logo_url. */
  avatar_url: string | null;
}

/** Os dados da página faltam na empresa salva no aparelho por uma versão anterior. */
export interface Company extends CompanyProfile, BookingRules, Partial<PageSettings & PageStatus> {
  id: string;
  operating_hours: unknown;
  first_name?: string | null;
  last_name?: string | null;
  onboarding_completed?: boolean | null;
}

export interface ScheduleBlock {
  id: string;
  /** AAAA-MM-DD */
  start_date: string;
  end_date: string;
  /** HH:MM:SS. Nulo nos dois campos = dia inteiro. */
  start_time: string | null;
  end_time: string | null;
  reason: string | null;
}
