export interface Employee {
  id: string;
  name: string;
  /** Só dígitos. */
  phone: string | null;
  avatar_url: string | null;
  active: boolean;
  /** Dono da empresa. Entra na equipe sozinho, ao criar a conta. */
  is_owner: boolean;
  /** Faz todos os serviços, inclusive os criados depois. */
  all_services: boolean;
  /** Lista de quem não faz todos. */
  service_ids: string[];
  /** Nulo = acompanha o horário da empresa. */
  working_hours: unknown;
}

export type EmployeeProfile = Pick<Employee, 'name' | 'phone' | 'avatar_url'>;
