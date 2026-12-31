export type FieldMode = 'off' | 'optional' | 'required';
export type PaymentMethod = 'pix' | 'credit' | 'debit' | 'cash';

export interface Company {
  name: string;
  about: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  instagram: string | null;
  facebook: string | null;
  logo_url: string | null;
  cover_url: string | null;
  primary_color: string | null;
  /** Vazio no agendamento de uma página desligada. */
  slug: string | null;
}

export interface Rules {
  min_notice_minutes: number;
  window_days: number;
  cancel_deadline_minutes: number;
  show_prices: boolean;
  choose_employee: boolean;
  email: FieldMode;
  birth_date: FieldMode;
  notes: FieldMode;
  answer: FieldMode;
  question: string | null;
  payment_methods: PaymentMethod[];
}

export interface Service {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  minutes: number;
  image_url: string | null;
  price: number | null;
}

/** Sem a escolha do profissional, o banco só informa o que cada um faz. */
export interface Employee {
  id?: string;
  name?: string;
  image_url?: string | null;
  services: string[];
}

export interface Page {
  today: string;
  company: Company;
  rules: Rules;
  services: Service[];
  employees: Employee[];
}

export interface DaySlots {
  date: string;
  times: string[];
}

export interface Booking {
  company: Company;
  status: 'active' | 'canceled' | 'past';
  date: string;
  start: string;
  end: string;
  services: { name: string; minutes: number; price: number | null }[];
  total: number | null;
  payment_method: PaymentMethod | null;
  employee: string | null;
  cancel_until: string;
  can_cancel: boolean;
}

export type FieldName = 'name' | 'phone' | 'email' | 'birth_date' | 'notes' | 'answer' | 'payment_method';

export type PageResult = ({ ok: true } & Page) | { ok: false; reason: 'not_found' };

export type SlotsResult =
  | { ok: true; days: DaySlots[] }
  | { ok: false; reason: 'not_found' | 'invalid' | 'service_unavailable' | 'employee_unavailable' };

export type BookResult =
  | { ok: true; already: boolean; booking: Booking }
  | { ok: false; reason: 'fields'; fields: FieldName[] }
  | { ok: false; reason: 'changed'; price: number | null; minutes: number }
  | {
      ok: false;
      reason: 'not_found' | 'invalid' | 'limit' | 'service_unavailable' | 'employee_unavailable' | 'slot_taken' | 'retry';
    };

export type BookingResult = { ok: true; booking: Booking } | { ok: false; reason: 'not_found' };

export type CancelResult = BookingResult | { ok: false; reason: 'closed' | 'too_late'; booking: Booking };

export interface BookRequest {
  slug: string;
  code: string;
  serviceIds: string[];
  employeeId: string | null;
  date: string;
  time: string;
  name: string;
  phone: string;
  email: string;
  birthDate: string;
  notes: string;
  answer: string;
  payment: PaymentMethod | null;
  price: number | null;
  minutes: number;
}
