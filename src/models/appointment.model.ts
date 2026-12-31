export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'canceled' | 'no_show';
export type PaymentMethod = 'pix' | 'cash' | 'credit' | 'debit';

/** Cópia do serviço no dia da marcação. */
export interface AppointmentService {
  service_id: string | null;
  name: string;
  price: number;
  duration_minutes: number;
}

/** O que vem da página de agendamento. Falta no que foi salvo no aparelho por uma versão anterior. */
export interface LinkDetails {
  source: 'app' | 'link';
  created_at: string;
  /** O que o cliente pretende usar. payment_method é o que foi pago. */
  expected_payment_method: PaymentMethod | null;
  /** Nome digitado, quando difere do cadastro. */
  client_name_given: string | null;
  client_notes: string | null;
  /** A pergunta como estava no dia. */
  client_question: string | null;
  client_answer: string | null;
  /** Quando o cliente cancelou pelo link. */
  link_canceled_at: string | null;
}

export interface Appointment extends Partial<LinkDetails> {
  id: string;
  client_id: string | null;
  client_name: string;
  employee_id: string | null;
  employee_name: string;
  /** AAAA-MM-DD */
  appointment_date: string;
  /** HH:MM */
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  /** Valor cobrado. Pode ter sido ajustado pelo dono. */
  total_price: number;
  /** Soma dos serviços no dia da marcação. */
  original_price: number;
  payment_method: PaymentMethod | null;
  notes: string | null;
  /** Repetição de que faz parte. */
  series_id: string | null;
  /** Versão lida do banco: gravar por cima de outra é recusado. */
  updated_at: string;
  services: AppointmentService[];
}

export interface AppointmentInput {
  /** Ao criar, vem do app: repetir o envio não duplica. */
  id: string;
  /** Versão que estava na tela. Nulo cria. */
  updatedAt: string | null;
  clientId: string;
  employeeId: string;
  date: string;
  startTime: string;
  serviceIds: string[];
  /** Soma dos serviços mostrada na tela. O banco recusa se tiver mudado. */
  price: number;
  minutes: number;
  /** Nulo usa a soma dos serviços. */
  total: number | null;
  notes: string | null;
}

/** Um agendamento de uma gravação em conjunto. */
export interface SeriesItem {
  id: string;
  date: string;
  /** Nulo cria. */
  updatedAt: string | null;
}

export interface SeriesInput extends Omit<AppointmentInput, 'id' | 'updatedAt' | 'date'> {
  seriesId: string;
  /** Agendamento aberto na tela, ao editar. */
  mainId: string | null;
  /** Gravados nesta ordem: ao adiar, do último para o primeiro. */
  items: SeriesItem[];
}
