import { supabase } from '~/lib/supabase';
import { WeekHours } from '~/models/company.model';
import { Employee, EmployeeProfile } from '~/models/employee.model';

import { getCompanyId } from './currentCompany';

const COLUMNS = 'id, name, phone, avatar_url, active, is_owner, all_services, working_hours';

/** Grava só as colunas recebidas. Nenhuma linha alterada é falha. */
async function updateEmployee(
  id: string,
  changes: Partial<EmployeeProfile> & { working_hours?: WeekHours | null; active?: boolean }
): Promise<void> {
  const companyId = await getCompanyId();
  const { data, error } = await supabase
    .from('employees')
    .update(changes)
    .eq('id', id)
    .eq('company_id', companyId)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Nenhum profissional foi alterado');
}

export const employeeService = {
  /** Toda a equipe, inclusive desativados: o dono primeiro, depois por nome. */
  async fetchEmployees(): Promise<Employee[]> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase
      .from('employees')
      .select(`${COLUMNS}, employee_services(service_id, services(active))`)
      .eq('company_id', companyId)
      .order('is_owner', { ascending: false })
      .order('name', { ascending: true });
    if (error) throw error;
    return data.map(({ employee_services: links, ...employee }) => ({
      ...employee,
      // Excluir um serviço só o desativa: o vínculo continua no banco
      service_ids: links.filter(({ services }) => services?.active).map(({ service_id }) => service_id),
    }));
  },

  /** Entra com todos os serviços e com o horário da empresa. */
  async createEmployee(profile: EmployeeProfile): Promise<Employee> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase
      .from('employees')
      .insert({ ...profile, company_id: companyId })
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return { ...data, service_ids: [] };
  },

  updateProfile: (id: string, profile: Partial<EmployeeProfile>): Promise<void> => updateEmployee(id, profile),

  /** Nulo volta a acompanhar o horário da empresa. */
  updateHours: (id: string, hours: WeekHours | null): Promise<void> => updateEmployee(id, { working_hours: hours }),

  setActive: (id: string, active: boolean): Promise<void> => updateEmployee(id, { active }),

  /** Troca a marca "todos" e a lista em uma operação só no banco. */
  async setServices({ id, all, serviceIds }: { id: string; all: boolean; serviceIds: string[] }): Promise<void> {
    // Só confere a conta: a função usa a empresa do próprio profissional
    await getCompanyId();
    const { error } = await supabase.rpc('set_employee_services', {
      p_employee_id: id,
      p_all: all,
      p_service_ids: all ? [] : serviceIds,
    });
    if (error) throw error;
  },
};
