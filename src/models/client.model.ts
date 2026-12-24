export interface Client {
  id: string;
  company_id?: string;
  name: string;
  /** Só dígitos: DDD + número. Use formatPhone para exibir. */
  phone: string;
  email?: string | null;
  /** DD/MM/AAAA */
  birth_date?: string | null;
  notes?: string | null;
  avatar_url?: string | null;
  active?: boolean;
  created_at?: string;
  updated_at?: string;
}
